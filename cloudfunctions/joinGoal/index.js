// cloudfunctions/joinGoal/index.js
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

/**
 * 加入目标云函数
 * 入参：{ inviteCode, nickName, avatarUrl }
 * - inviteCode: 邀请码（6位）
 * - nickName: 用户昵称
 * - avatarUrl: 用户头像 URL
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  const { inviteCode, nickName, avatarUrl } = event;

  // 参数校验
  if (!inviteCode || inviteCode.trim().length === 0) {
    return { success: false, message: '邀请码不能为空' };
  }

  try {
    // 通过邀请码查找目标
    const goalResult = await db.collection('goals')
      .where({ inviteCode: inviteCode.toUpperCase().trim() })
      .limit(1)
      .get();

    if (goalResult.data.length === 0) {
      return { success: false, message: '邀请码无效，请检查后重试' };
    }

    const goal = goalResult.data[0];

    // 检查目标状态
    if (goal.status === 'archived') {
      return { success: false, message: '该目标已归档，无法加入' };
    }
    if (goal.status === 'completed') {
      return { success: false, message: '该目标已完成，无法加入' };
    }

    // 检查是否已加入
    const isAlreadyMember = goal.members && goal.members.some(m => m.openid === openid);
    if (isAlreadyMember) {
      // 已经是成员，直接返回目标信息
      return {
        success: true,
        alreadyJoined: true,
        goalId: goal._id,
        goal,
        message: '您已经是该目标成员',
      };
    }

    // 更新用户信息缓存
    const userInfo = {
      nickName: nickName || '用户',
      avatarUrl: avatarUrl || '',
    };
    try {
      await db.collection('users').doc(openid).set({
        data: {
          nickName: userInfo.nickName,
          avatarUrl: userInfo.avatarUrl,
          updatedAt: db.serverDate(),
        },
      });
    } catch (e) {
      // 忽略用户信息更新失败
    }

    // 构建新成员对象
    const newMember = {
      openid,
      nickName: userInfo.nickName,
      avatarUrl: userInfo.avatarUrl,
      ratio: 50, // 默认比例，equal 模式下忽略
      customAmount: null,
    };

    // 追加新成员到 members 数组
    const updateResult = await db.collection('goals').doc(goal._id).update({
      data: {
        members: _.push(newMember),
        updatedAt: db.serverDate(),
      },
    });

    if (updateResult.stats.updated === 0) {
      return { success: false, message: '加入失败，请重试' };
    }

    // 返回更新后的目标
    const updatedGoalResult = await db.collection('goals').doc(goal._id).get();

    return {
      success: true,
      alreadyJoined: false,
      goalId: goal._id,
      goal: updatedGoalResult.data,
    };
  } catch (err) {
    console.error('joinGoal error:', err);
    return { success: false, message: err.message || '加入失败，请重试' };
  }
};
