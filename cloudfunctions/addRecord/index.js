// cloudfunctions/addRecord/index.js
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

/**
 * 添加存入记录云函数
 * 入参：{ goalId, amount, note }
 * - goalId: 目标 ID
 * - amount: 本次存入金额（分）
 * - note: 备注（可选）
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  const { goalId, amount, note } = event;

  // 参数校验
  if (!goalId) {
    return { success: false, message: '目标 ID 不能为空' };
  }
  if (!amount || amount <= 0) {
    return { success: false, message: '存入金额必须大于0' };
  }
  if (!Number.isInteger(Math.round(amount))) {
    return { success: false, message: '金额格式不正确' };
  }

  const amountInt = Math.round(amount); // 确保是整数（分）

  try {
    // 验证目标存在且用户是成员
    const goalResult = await db.collection('goals').doc(goalId).get();
    const goal = goalResult.data;

    if (!goal) {
      return { success: false, message: '目标不存在' };
    }
    if (goal.status === 'archived') {
      return { success: false, message: '该目标已归档' };
    }

    // 检查用户是否是成员
    const isMember = goal.members && goal.members.some(m => m.openid === openid);
    if (!isMember) {
      return { success: false, message: '您不是该目标的成员，无法存入' };
    }

    // 获取用户信息
    let userNickName = '用户';
    let userAvatarUrl = '';
    try {
      const userResult = await db.collection('users').doc(openid).get();
      if (userResult.data) {
        userNickName = userResult.data.nickName || '用户';
        userAvatarUrl = userResult.data.avatarUrl || '';
      }
    } catch (e) {
      // 从 goal.members 中获取用户信息作为备选
      const memberInfo = goal.members.find(m => m.openid === openid);
      if (memberInfo) {
        userNickName = memberInfo.nickName || '用户';
        userAvatarUrl = memberInfo.avatarUrl || '';
      }
    }

    // 写入 records 集合
    const recordData = {
      goalId,
      userId: openid,
      nickName: userNickName,
      avatarUrl: userAvatarUrl,
      amount: amountInt,
      note: note ? note.trim() : '',
      createdAt: db.serverDate(),
    };

    const addResult = await db.collection('records').add({ data: recordData });

    // 原子操作更新 goals.savedAmount
    const newSavedAmount = (goal.savedAmount || 0) + amountInt;

    // 检查是否达成目标
    const isCompleted = newSavedAmount >= goal.totalAmount;
    const updateData = {
      savedAmount: _.inc(amountInt),
      updatedAt: db.serverDate(),
    };
    if (isCompleted) {
      updateData.status = 'completed';
    }

    await db.collection('goals').doc(goalId).update({ data: updateData });

    return {
      success: true,
      recordId: addResult._id,
      newSavedAmount,
      isCompleted,
    };
  } catch (err) {
    console.error('addRecord error:', err);
    if (err.errCode === -503001) {
      return { success: false, message: '目标不存在或已删除' };
    }
    return { success: false, message: err.message || '存入失败，请重试' };
  }
};
