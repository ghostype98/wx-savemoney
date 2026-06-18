// pages/stats/stats.js - 统计排行页
const { fenToYuan, formatDate } = require('../../utils/format');

Page({
  data: {
    loading: true,
    // 总览数据
    totalGoals: 0,
    completedGoals: 0,
    totalSaved: 0,
    totalSavedYuan: '0.00',
    // 全部目标列表（用于成员统计）
    goals: [],
    // 全局成员贡献排行
    memberRankList: [],
    // 本月每日存入趋势（最近30天）
    monthlyTrend: [],
    maxDailyAmount: 1,   // 柱状图最大高度参考值
    // 激励徽章
    badges: [],
  },

  onLoad() {
    this.loadStats();
  },

  onShow() {
    this.loadStats();
  },

  onPullDownRefresh() {
    this.loadStats().then(() => {
      wx.stopPullDownRefresh();
    });
  },

  /**
   * 加载统计数据
   */
  async loadStats() {
    this.setData({ loading: true });
    try {
      // 并发获取：目标列表 + 用户存入记录
      const [goalsResult, recordsResult] = await Promise.all([
        wx.cloud.callFunction({
          name: 'getGoalDetail',
          data: { action: 'listMyGoals' },
        }),
        wx.cloud.database().collection('records')
          .orderBy('createdAt', 'desc')
          .limit(200)
          .get()
          .catch(() => ({ data: [] })),
      ]);

      const goals = (goalsResult.result && goalsResult.result.goals) || [];
      const records = recordsResult.data || [];

      // 计算总览
      const totalGoals = goals.length;
      const completedGoals = goals.filter(g => g.status === 'completed').length;
      const totalSaved = goals.reduce((sum, g) => sum + (g.savedAmount || 0), 0);

      // 计算本月趋势（最近30天每天存入总额）
      const monthlyTrend = this._calcMonthlyTrend(records);
      const maxDailyAmount = Math.max(...monthlyTrend.map(d => d.amount), 1);

      // 计算全局成员排行（跨所有目标）
      const memberRankList = this._calcGlobalMemberRank(goals, records);

      // 生成激励徽章
      const badges = this._calcBadges(records, memberRankList);

      this.setData({
        totalGoals,
        completedGoals,
        totalSaved,
        totalSavedYuan: fenToYuan(totalSaved),
        goals,
        memberRankList,
        monthlyTrend,
        maxDailyAmount,
        badges,
        loading: false,
      });
    } catch (err) {
      console.error('加载统计失败', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
      this.setData({ loading: false });
    }
  },

  /**
   * 计算最近30天每日存入趋势
   * @param {Array} records
   * @returns {Array} [{date, dateLabel, amount, amountYuan, barHeight}]
   */
  _calcMonthlyTrend(records) {
    const now = new Date();
    const days = [];
    // 生成最近14天（手机屏幕显示友好）
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      days.push({
        date: formatDate(d, 'YYYY-MM-DD'),
        dateLabel: `${d.getMonth() + 1}/${d.getDate()}`,
        amount: 0,
      });
    }

    // 统计每天的存入总额
    const dayMap = {};
    days.forEach(d => {
      dayMap[d.date] = d;
    });

    records.forEach(r => {
      if (!r.createdAt) return;
      const dateStr = formatDate(new Date(r.createdAt), 'YYYY-MM-DD');
      if (dayMap[dateStr]) {
        dayMap[dateStr].amount += r.amount || 0;
      }
    });

    const maxAmount = Math.max(...days.map(d => d.amount), 1);

    return days.map(d => ({
      ...d,
      amountYuan: fenToYuan(d.amount, 0),
      // 柱状图高度百分比（0-100）
      barHeight: Math.round((d.amount / maxAmount) * 100),
      isToday: d.date === formatDate(now, 'YYYY-MM-DD'),
    }));
  },

  /**
   * 计算全局成员贡献排行（跨所有目标汇总）
   * @param {Array} goals
   * @param {Array} records
   * @returns {Array}
   */
  _calcGlobalMemberRank(goals, records) {
    // 收集所有成员信息（openid 去重）
    const memberMap = {};
    goals.forEach(goal => {
      (goal.members || []).forEach(m => {
        if (!memberMap[m.openid]) {
          memberMap[m.openid] = {
            openid: m.openid,
            nickName: m.nickName || '用户',
            avatarUrl: m.avatarUrl || '',
            totalSaved: 0,
          };
        }
      });
    });

    // 累加每人总存入
    records.forEach(r => {
      if (memberMap[r.userId]) {
        memberMap[r.userId].totalSaved += r.amount || 0;
      }
    });

    const rankList = Object.values(memberMap)
      .sort((a, b) => b.totalSaved - a.totalSaved)
      .map((m, idx) => ({
        ...m,
        rank: idx + 1,
        totalSavedYuan: fenToYuan(m.totalSaved),
        medal: idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`,
      }));

    return rankList;
  },

  /**
   * 计算激励徽章
   * @param {Array} records
   * @param {Array} memberRankList
   */
  _calcBadges(records, memberRankList) {
    const badges = [];
    const app = getApp();
    const myOpenid = app.globalData.openid;

    const myRecords = records.filter(r => r.userId === myOpenid)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    // 首次存入徽章
    if (myRecords.length > 0) {
      badges.push({ icon: '🌱', name: '初心者', desc: '完成第一次存入' });
    }

    // 存入10次
    if (myRecords.length >= 10) {
      badges.push({ icon: '💪', name: '坚持者', desc: '累计存入10次' });
    }

    // 连续7天存入
    const hasSevenDays = this._checkContinuousDays(myRecords, 7);
    if (hasSevenDays) {
      badges.push({ icon: '🔥', name: '连续7天', desc: '连续7天都有存入' });
    }

    // 团队 MVP（排行第一且有存入）
    if (memberRankList.length > 0 && memberRankList[0].openid === myOpenid && memberRankList[0].totalSaved > 0) {
      badges.push({ icon: '👑', name: '团队MVP', desc: '团队总存入第一名' });
    }

    // 大额存入（单次超过1000元）
    const bigDeposit = myRecords.find(r => r.amount >= 100000); // 1000元 = 100000分
    if (bigDeposit) {
      badges.push({ icon: '💎', name: '大手笔', desc: '单次存入超过¥1000' });
    }

    return badges;
  },

  /**
   * 检查是否有连续 N 天存入记录
   * @param {Array} records - 按时间升序排列的记录
   * @param {number} n - 连续天数
   * @returns {boolean}
   */
  _checkContinuousDays(records, n) {
    if (records.length < n) return false;
    // 提取所有存入日期（去重）
    const dateSet = new Set(records.map(r => {
      if (!r.createdAt) return '';
      return formatDate(new Date(r.createdAt), 'YYYY-MM-DD');
    }));
    const dates = Array.from(dateSet).filter(Boolean).sort();
    if (dates.length < n) return false;

    let consecutive = 1;
    for (let i = 1; i < dates.length; i++) {
      const prev = new Date(dates[i - 1]);
      const curr = new Date(dates[i]);
      const diff = (curr - prev) / (1000 * 60 * 60 * 24);
      if (diff === 1) {
        consecutive++;
        if (consecutive >= n) return true;
      } else {
        consecutive = 1;
      }
    }
    return false;
  },
});
