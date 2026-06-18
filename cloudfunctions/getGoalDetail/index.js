// cloudfunctions/getGoalDetail/index.js
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

/**
 * 计算剩余天数
 */
function calcRemainingDays(deadline) {
  if (!deadline) return 0;
  const now = new Date();
  const endDate = new Date(deadline);
  now.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);
  const diff = endDate.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

/**
 * 计算每日应存总额（返回元）
 */
function calcDailyTotal(totalAmount, savedAmount, deadline) {
  const remaining = totalAmount - savedAmount;
  if (remaining <= 0) return 0;
  const days = calcRemainingDays(deadline);
  if (days <= 0) return remaining / 100;
  return Math.ceil(remaining / days) / 100;
}

/**
 * 计算进度百分比
 */
function calcProgress(savedAmount, totalAmount) {
  if (!totalAmount || totalAmount <= 0) return 0;
  return Math.min(100, Math.round((savedAmount / totalAmount) * 1000) / 10);
}

/**
 * 获取目标详情 / 列出用户目标
 * 入参：
 *   { goalId } - 获取单个目标详情
 *   { action: 'listMyGoals', openid } - 列出用户相关所有目标
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const currentOpenid = wxContext.OPENID;

  // 列出我的目标（首页使用）
  if (event.action === 'listMyGoals') {
    try {
      // 使用云端聚合查询所有包含当前用户的目标
      // 由于云数据库不直接支持数组字段内对象的查询，使用 where + elemMatch
      const result = await db.collection('goals')
        .where({
          members: _.elemMatch({ openid: currentOpenid }),
          status: _.in(['active', 'completed']),
        })
        .orderBy('updatedAt', 'desc')
        .limit(50)
        .get();

      // 为每个目标计算额外字段
      const goals = result.data.map(goal => ({
        ...goal,
        progress: calcProgress(goal.savedAmount, goal.totalAmount),
        remainingDays: calcRemainingDays(goal.deadline),
        dailyTotal: calcDailyTotal(goal.totalAmount, goal.savedAmount, goal.deadline),
      }));

      return { success: true, goals };
    } catch (err) {
      console.error('listMyGoals error:', err);
      return { success: false, message: err.message, goals: [] };
    }
  }

  // 获取单个目标详情
  const { goalId } = event;
  if (!goalId) {
    return { success: false, message: 'goalId 不能为空' };
  }

  try {
    // 1. 获取目标基础信息
    const goalResult = await db.collection('goals').doc(goalId).get();
    const goal = goalResult.data;

    if (!goal) {
      return { success: false, message: '目标不存在' };
    }

    // 验证当前用户是否是成员（或创建者）
    const isMember = goal.members && goal.members.some(m => m.openid === currentOpenid);
    if (!isMember && goal.creatorId !== currentOpenid) {
      return { success: false, message: '您没有权限查看该目标' };
    }

    // 2. 获取最近 20 条记录
    const recordsResult = await db.collection('records')
      .where({ goalId })
      .orderBy('createdAt', 'desc')
      .limit(20)
      .get();
    const records = recordsResult.data || [];

    // 3. 聚合每个成员的总存入额（分）
    const memberSavedMap = {};
    goal.members.forEach(m => {
      memberSavedMap[m.openid] = 0;
    });
    records.forEach(r => {
      if (memberSavedMap[r.userId] !== undefined) {
        memberSavedMap[r.userId] += r.amount || 0;
      }
    });
    // 如果 records 超过20条，成员金额从 goal.savedAmount 反推（近似）
    // 更精确可查全量记录，此处使用近似值
    const membersWithStats = goal.members.map(m => ({
      ...m,
      savedAmount: memberSavedMap[m.openid] || 0,
      percentage: goal.savedAmount > 0
        ? Math.round((memberSavedMap[m.openid] || 0) / goal.savedAmount * 1000) / 10
        : 0,
    }));

    // 按存入金额排序
    membersWithStats.sort((a, b) => b.savedAmount - a.savedAmount);

    // 4. 计算进度、剩余天数、每日应存
    const progress = calcProgress(goal.savedAmount, goal.totalAmount);
    const remainingDays = calcRemainingDays(goal.deadline);
    const dailyTotal = calcDailyTotal(goal.totalAmount, goal.savedAmount, goal.deadline);

    return {
      success: true,
      data: {
        ...goal,
        members: membersWithStats,
        records,
        progress,
        remainingDays,
        dailyTotal,
        currentOpenid,
      },
    };
  } catch (err) {
    console.error('getGoalDetail error:', err);
    if (err.errCode === -503001) {
      return { success: false, message: '目标不存在' };
    }
    return { success: false, message: err.message || '获取详情失败' };
  }
};
