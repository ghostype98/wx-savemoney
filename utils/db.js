// utils/db.js - 数据库操作封装

const db = wx.cloud.database();
const _ = db.command;

/**
 * 集合名称常量
 */
const COLLECTIONS = {
  GOALS: 'goals',
  RECORDS: 'records',
  USERS: 'users',
};

/**
 * 通用错误处理
 * @param {Error} err - 错误对象
 * @param {string} [context=''] - 错误上下文描述
 */
function handleDBError(err, context = '') {
  console.error(`[DB Error] ${context}:`, err);
  wx.showToast({
    title: '网络异常，请稍后重试',
    icon: 'none',
    duration: 2000,
  });
  throw err;
}

// ==================== Goals 集合操作 ====================

/**
 * 获取用户的所有目标（我创建的 + 我参与的）
 * @param {string} openid - 用户 openid
 * @returns {Promise<Array>} 目标列表
 */
async function getMyGoals(openid) {
  try {
    // 查询我作为成员的目标（通过云函数查询，避免权限问题）
    const result = await wx.cloud.callFunction({
      name: 'getGoalDetail',
      data: { action: 'listMyGoals', openid },
    });
    return result.result.goals || [];
  } catch (err) {
    handleDBError(err, 'getMyGoals');
  }
}

/**
 * 通过邀请码查找目标
 * @param {string} inviteCode - 邀请码
 * @returns {Promise<Object|null>} 目标信息
 */
async function getGoalByInviteCode(inviteCode) {
  try {
    const result = await db.collection(COLLECTIONS.GOALS)
      .where({ inviteCode: inviteCode.toUpperCase() })
      .limit(1)
      .get();
    return result.data.length > 0 ? result.data[0] : null;
  } catch (err) {
    handleDBError(err, 'getGoalByInviteCode');
  }
}

/**
 * 获取目标详情（通过云函数，支持聚合计算）
 * @param {string} goalId - 目标 ID
 * @returns {Promise<Object>} 完整目标详情
 */
async function getGoalDetail(goalId) {
  try {
    const result = await wx.cloud.callFunction({
      name: 'getGoalDetail',
      data: { goalId },
    });
    if (!result.result.success) {
      throw new Error(result.result.message || '获取目标详情失败');
    }
    return result.result.data;
  } catch (err) {
    handleDBError(err, 'getGoalDetail');
  }
}

// ==================== Records 集合操作 ====================

/**
 * 获取目标的最近记录
 * @param {string} goalId - 目标 ID
 * @param {number} [limit=20] - 最多返回条数
 * @returns {Promise<Array>} 记录列表
 */
async function getGoalRecords(goalId, limit = 20) {
  try {
    const result = await db.collection(COLLECTIONS.RECORDS)
      .where({ goalId })
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();
    return result.data || [];
  } catch (err) {
    handleDBError(err, 'getGoalRecords');
  }
}

/**
 * 获取用户在所有目标的记录（用于统计页）
 * @param {string} openid - 用户 openid
 * @param {number} [limit=100] - 最多返回条数
 * @returns {Promise<Array>} 记录列表
 */
async function getUserRecords(openid, limit = 100) {
  try {
    const result = await db.collection(COLLECTIONS.RECORDS)
      .where({ userId: openid })
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();
    return result.data || [];
  } catch (err) {
    handleDBError(err, 'getUserRecords');
  }
}

// ==================== Users 集合操作 ====================

/**
 * 更新或创建用户信息缓存
 * @param {string} openid - 用户 openid
 * @param {Object} userInfo - 用户信息 { nickName, avatarUrl }
 * @returns {Promise<void>}
 */
async function upsertUser(openid, userInfo) {
  try {
    await db.collection(COLLECTIONS.USERS).doc(openid).set({
      data: {
        nickName: userInfo.nickName,
        avatarUrl: userInfo.avatarUrl,
        updatedAt: db.serverDate(),
      },
    });
  } catch (err) {
    console.error('[DB Error] upsertUser:', err);
    // 用户缓存失败不阻塞主流程
  }
}

module.exports = {
  db,
  _,
  COLLECTIONS,
  getMyGoals,
  getGoalByInviteCode,
  getGoalDetail,
  getGoalRecords,
  getUserRecords,
  upsertUser,
};
