// cloudfunctions/createGoal/index.js
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

/**
 * 生成唯一邀请码（6位大写字母+数字）
 * @returns {string}
 */
function generateInviteCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * 确保邀请码唯一性
 * @returns {Promise<string>} 唯一邀请码
 */
async function getUniqueInviteCode() {
  let code = '';
  let isUnique = false;
  let retries = 0;
  while (!isUnique && retries < 10) {
    code = generateInviteCode();
    const result = await db.collection('goals').where({ inviteCode: code }).limit(1).get();
    if (result.data.length === 0) {
      isUnique = true;
    }
    retries++;
  }
  return code;
}

/**
 * 创建目标云函数
 * 入参：{ name, imageUrl, totalAmount, deadline, splitMode, members }
 * - name: 目标名称
 * - imageUrl: 目标图片云存储路径（可选）
 * - totalAmount: 总金额（分）
 * - deadline: 截止日期 'YYYY-MM-DD'
 * - splitMode: 分摊模式 equal/ratio/custom
 * - members: 邀请成员列表（不含创建者，由云函数自动补全）
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  const { name, imageUrl, totalAmount, deadline, splitMode, members = [] } = event;

  // 参数校验
  if (!name || !name.trim()) {
    return { success: false, message: '目标名称不能为空' };
  }
  if (!totalAmount || totalAmount <= 0) {
    return { success: false, message: '目标金额必须大于0' };
  }
  if (!deadline) {
    return { success: false, message: '截止日期不能为空' };
  }
  // 日期不能是过去
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const deadlineDate = new Date(deadline);
  if (deadlineDate <= now) {
    return { success: false, message: '截止日期不能是过去的日期' };
  }

  try {
    // 获取唯一邀请码
    const inviteCode = await getUniqueInviteCode();

    // 构建创建者信息（从 users 集合获取，如没有则用默认值）
    let creatorInfo = { nickName: '用户', avatarUrl: '' };
    try {
      const userResult = await db.collection('users').doc(openid).get();
      if (userResult.data) {
        creatorInfo = {
          nickName: userResult.data.nickName || '用户',
          avatarUrl: userResult.data.avatarUrl || '',
        };
      }
    } catch (e) {
      // 用户信息不存在，使用默认值
    }

    // 构建创建者成员条目
    const creatorMember = {
      openid,
      nickName: creatorInfo.nickName,
      avatarUrl: creatorInfo.avatarUrl,
      ratio: 50, // 默认比例，后续可调整
      customAmount: null,
    };

    // 合并成员列表（创建者在第一位）
    const allMembers = [creatorMember, ...members.filter(m => m.openid !== openid)];

    // 如果是 equal 模式，重置所有成员 ratio 为均等
    if (splitMode === 'equal') {
      const equalRatio = Math.floor(100 / allMembers.length);
      allMembers.forEach((m, idx) => {
        m.ratio = idx === 0 ? 100 - equalRatio * (allMembers.length - 1) : equalRatio;
      });
    }

    // 写入 goals 集合
    const goalData = {
      creatorId: openid,
      name: name.trim(),
      imageUrl: imageUrl || '',
      totalAmount: Math.round(totalAmount),
      deadline,
      splitMode: splitMode || 'equal',
      members: allMembers,
      savedAmount: 0,
      status: 'active',
      inviteCode,
      createdAt: db.serverDate(),
      updatedAt: db.serverDate(),
    };

    const addResult = await db.collection('goals').add({ data: goalData });

    return {
      success: true,
      goalId: addResult._id,
      inviteCode,
    };
  } catch (err) {
    console.error('createGoal error:', err);
    return { success: false, message: err.message || '创建失败，请重试' };
  }
};
