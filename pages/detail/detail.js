// pages/detail/detail.js - 目标详情页
const { calcDailyPerPerson, calcRemainingDays, calcDailyTotal } = require('../../utils/calc');
const { fenToYuan, formatRelativeTime, formatRemainingDays } = require('../../utils/format');

Page({
  data: {
    goalId: '',
    goal: null,
    records: [],
    members: [],
    progress: 0,
    remainingDays: 0,
    dailyTotal: 0,
    dailyPerPerson: [],
    currentOpenid: '',
    loading: true,
    // 头部背景渐变颜色
    headerBg: 'linear-gradient(135deg, #07C160, #1aad19)',
  },

  onLoad(options) {
    const { goalId } = options;
    if (!goalId) {
      wx.showToast({ title: '参数错误', icon: 'none' });
      wx.navigateBack();
      return;
    }
    this.setData({ goalId });
    this.loadGoalDetail();
  },

  onShow() {
    // 从存入页返回后刷新
    if (this.data.goalId && !this.data.loading) {
      this.loadGoalDetail();
    }
  },

  onPullDownRefresh() {
    this.loadGoalDetail().then(() => {
      wx.stopPullDownRefresh();
    });
  },

  /**
   * 加载目标详情
   */
  async loadGoalDetail() {
    this.setData({ loading: true });
    wx.showNavigationBarLoading();
    try {
      const result = await wx.cloud.callFunction({
        name: 'getGoalDetail',
        data: { goalId: this.data.goalId },
      });

      if (!result.result || !result.result.success) {
        const msg = (result.result && result.result.message) || '获取详情失败';
        wx.showToast({ title: msg, icon: 'none' });
        wx.hideNavigationBarLoading();
        this.setData({ loading: false });
        return;
      }

      const data = result.result.data;
      const { goal, records, members, progress, remainingDays, dailyTotal, currentOpenid } = this._processGoalData(data);

      wx.setNavigationBarTitle({ title: goal.name || '目标详情' });

      this.setData({
        goal,
        records,
        members,
        progress,
        remainingDays,
        remainingDaysText: formatRemainingDays(remainingDays),
        dailyTotal,
        dailyTotalStr: dailyTotal.toFixed(2),
        dailyPerPerson: calcDailyPerPerson(dailyTotal, data.members, data.splitMode).map(p => ({
          ...p,
          amountStr: p.amount.toFixed(2),
        })),
        currentOpenid,
        loading: false,
      });
    } catch (err) {
      console.error('加载详情失败', err);
      wx.showToast({ title: '加载失败，请重试', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.hideNavigationBarLoading();
    }
  },

  /**
   * 处理云函数返回的目标数据，添加前端展示字段
   */
  _processGoalData(data) {
    const goal = {
      ...data,
      totalAmountYuan: fenToYuan(data.totalAmount),
      savedAmountYuan: fenToYuan(data.savedAmount),
      remainingAmountYuan: fenToYuan(Math.max(0, data.totalAmount - data.savedAmount)),
      progress: data.progress || 0,
      remainingDays: data.remainingDays || 0,
      statusText: data.status === 'completed' ? '已完成' : data.status === 'archived' ? '已归档' : '进行中',
      isCompleted: data.status === 'completed',
    };

    const members = (data.members || []).map(m => ({
      ...m,
      savedAmountYuan: fenToYuan(m.savedAmount || 0),
      percentage: m.percentage || 0,
    }));

    const records = (data.records || []).map(r => ({
      ...r,
      amountYuan: fenToYuan(r.amount),
      timeText: formatRelativeTime(r.createdAt),
    }));

    return {
      goal,
      records,
      members,
      progress: data.progress || 0,
      remainingDays: data.remainingDays || 0,
      dailyTotal: data.dailyTotal || 0,
      currentOpenid: data.currentOpenid || '',
    };
  },

  /**
   * 跳转到存入页
   */
  goToDeposit() {
    if (this.data.goal && this.data.goal.isCompleted) {
      wx.showToast({ title: '该目标已完成 🎉', icon: 'none' });
      return;
    }
    wx.navigateTo({
      url: `/pages/deposit/deposit?goalId=${this.data.goalId}&goalName=${encodeURIComponent(this.data.goal.name)}&dailyTotal=${this.data.dailyTotal}`,
    });
  },

  /**
   * 复制邀请码
   */
  copyInviteCode() {
    const code = this.data.goal && this.data.goal.inviteCode;
    if (!code) return;
    wx.setClipboardData({
      data: `加入我们的存钱目标「${this.data.goal.name}」，邀请码：${code}`,
      success: () => {
        wx.showToast({ title: '邀请码已复制', icon: 'success' });
      },
    });
  },

  /**
   * 分享目标
   */
  onShareAppMessage() {
    const goal = this.data.goal;
    return {
      title: `一起存钱达成「${goal ? goal.name : '存钱目标'}」！`,
      path: `/pages/join/join?inviteCode=${goal ? goal.inviteCode : ''}`,
    };
  },
});
