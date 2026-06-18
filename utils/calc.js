// utils/calc.js - 核心计算逻辑

/**
 * 计算剩余天数
 * @param {string} deadline - 截止日期，格式 'YYYY-MM-DD'
 * @returns {number} 剩余天数（最小为 0）
 */
function calcRemainingDays(deadline) {
  if (!deadline) return 0;
  const now = new Date();
  const endDate = new Date(deadline);
  // 将时间归零到当天开始
  now.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);
  const diff = endDate.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

/**
 * 计算每日应存总额
 * @param {number} totalAmount - 目标总金额（分）
 * @param {number} savedAmount - 已存金额（分）
 * @param {string} deadline - 截止日期
 * @returns {number} 每日应存总额（元，保留2位小数）
 */
function calcDailyTotal(totalAmount, savedAmount, deadline) {
  const remaining = totalAmount - savedAmount;
  if (remaining <= 0) return 0;
  const days = calcRemainingDays(deadline);
  if (days <= 0) return remaining / 100; // 已过期，全额
  return Math.ceil(remaining / days) / 100; // 向上取整后转元
}

/**
 * 计算每人每日应存金额
 * @param {number} dailyTotal - 团队每日应存总额（元）
 * @param {Array} members - 成员列表
 * @param {string} splitMode - 分摊模式：equal / ratio / custom
 * @returns {Array} 每个成员每日应存金额（元），结构 [{openid, amount}]
 */
function calcDailyPerPerson(dailyTotal, members, splitMode) {
  if (!members || members.length === 0) return [];
  if (dailyTotal <= 0) {
    return members.map(m => ({ openid: m.openid, amount: 0 }));
  }

  if (splitMode === 'equal') {
    // 均分：每人相同
    const perPerson = Math.round((dailyTotal / members.length) * 100) / 100;
    return members.map(m => ({ openid: m.openid, amount: perPerson }));
  }

  if (splitMode === 'ratio') {
    // 按比例：根据 ratio 字段
    const totalRatio = members.reduce((sum, m) => sum + (m.ratio || 0), 0);
    if (totalRatio === 0) {
      // 比例全为0时降级为均分
      const perPerson = Math.round((dailyTotal / members.length) * 100) / 100;
      return members.map(m => ({ openid: m.openid, amount: perPerson }));
    }
    return members.map(m => ({
      openid: m.openid,
      amount: Math.round(dailyTotal * ((m.ratio || 0) / totalRatio) * 100) / 100,
    }));
  }

  if (splitMode === 'custom') {
    // 定额：每人固定金额（分转元）
    return members.map(m => ({
      openid: m.openid,
      amount: m.customAmount ? m.customAmount / 100 : 0,
    }));
  }

  // 默认均分
  const perPerson = Math.round((dailyTotal / members.length) * 100) / 100;
  return members.map(m => ({ openid: m.openid, amount: perPerson }));
}

/**
 * 计算完成进度（百分比）
 * @param {number} savedAmount - 已存金额（分）
 * @param {number} totalAmount - 目标总金额（分）
 * @returns {number} 进度百分比，0-100
 */
function calcProgress(savedAmount, totalAmount) {
  if (!totalAmount || totalAmount <= 0) return 0;
  const progress = (savedAmount / totalAmount) * 100;
  return Math.min(100, Math.max(0, Math.round(progress * 10) / 10));
}

/**
 * 计算成员贡献排行
 * @param {Array} members - 成员列表（来自 goal.members）
 * @param {Array} records - 存入记录列表
 * @returns {Array} 排行结果，按贡献金额降序，带排名和百分比
 */
function calcMemberRank(members, records) {
  if (!members || members.length === 0) return [];

  // 统计每个成员总存入金额（分）
  const amountMap = {};
  members.forEach(m => {
    amountMap[m.openid] = 0;
  });
  (records || []).forEach(r => {
    if (amountMap[r.userId] !== undefined) {
      amountMap[r.userId] += r.amount || 0;
    } else {
      // 成员可能是后来加入的，仍然统计
      amountMap[r.userId] = (amountMap[r.userId] || 0) + (r.amount || 0);
    }
  });

  // 计算总存入
  const totalSaved = Object.values(amountMap).reduce((a, b) => a + b, 0);

  // 构建排行数组
  const rankList = members.map(m => ({
    openid: m.openid,
    nickName: m.nickName || '用户',
    avatarUrl: m.avatarUrl || '',
    savedAmount: amountMap[m.openid] || 0,
    ratio: m.ratio || 0,
    percentage: totalSaved > 0
      ? Math.round((amountMap[m.openid] || 0) / totalSaved * 1000) / 10
      : 0,
  }));

  // 按存入金额降序排序
  rankList.sort((a, b) => b.savedAmount - a.savedAmount);

  // 添加排名
  rankList.forEach((item, index) => {
    item.rank = index + 1;
  });

  return rankList;
}

module.exports = {
  calcRemainingDays,
  calcDailyTotal,
  calcDailyPerPerson,
  calcProgress,
  calcMemberRank,
};
