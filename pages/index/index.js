const { upsertUser } = require('../../utils/db');
// pages/index/index.js - 首页：我的目标列表
const { calcDailyTotal, calcProgress, calcRemainingDays } = require('../../utils/calc');
const { fenToYuan, formatRemainingDays } = require('../../utils/format');

Page({
  data: {
    userInfo: null,
    goals: [],
    loading: true,
    hasGoals: false,
  },

  onLoad() {
    this.loadUserInfo();
  },

  onShow() {
    // 每次显示页面都刷新列表（从详情页返回后更新数据）
    this.loadGoals();
  },

  onPullDownRefresh() {
    this.loadGoals().then(() => {
      wx.stopPullDownRefresh();
    });
  },

  /**
   * 加载用户信息（通过 getUserProfile 获取）
   */
  loadUserInfo() {
    // 先从全局 data 获取缓存
    const app = getApp();
    if (app.globalData.userInfo) {
      this.setData({ userInfo: app.globalData.userInfo });
    }
  },

  /**
   * 加载我的目标列表
   */
  async loadGoals() {
    this.setData({ loading: true });
    try {
      const result = await wx.cloud.callFunction({
        name: 'getGoalDetail',
        data: { action: 'listMyGoals' },
      });

      if (result.result && result.result.success) {
        const goals = (result.result.goals || []).map(goal => ({
          ...goal,
          totalAmountYuan: fenToYuan(goal.totalAmount),
          savedAmountYuan: fenToYuan(goal.savedAmount),
          progress: calcProgress(goal.savedAmount, goal.totalAmount),
          remainingDays: calcRemainingDays(goal.deadline),
          remainingDaysText: formatRemainingDays(calcRemainingDays(goal.deadline)),
          dailyTotalYuan: calcDailyTotal(goal.totalAmount, goal.savedAmount, goal.deadline).toFixed(2),
          displayMembers: (goal.members || []).slice(0, 5),
          moreMembers: Math.max(0, (goal.members || []).length - 5),
          // emoji 占位（无图片时）
          emoji: this._getGoalEmoji(goal.name),
        }));

        this.setData({
          goals,
          hasGoals: goals.length > 0,
          loading: false,
        });
      } else {
        this.setData({ loading: false });
      }
    } catch (err) {
      console.error('加载目标列表失败', err);
      wx.showToast({ title: '加载失败，请下拉刷新', icon: 'none' });
      this.setData({ loading: false });
    }
  },

  /**
   * 根据目标名称返回合适的 emoji
   * @param {string} name
   * @returns {string}
   */
  _getGoalEmoji(name) {
    const emojiMap = [
      { keywords: ['旅游', '旅行', '出行', '出国', '日本', '欧洲', '国外'], emoji: '✈️' },
      { keywords: ['车', '汽车', '买车'], emoji: '🚗' },
      { keywords: ['房', '买房', '装修'], emoji: '🏠' },
      { keywords: ['手机', '电脑', '相机', '数码', '电子'], emoji: '📱' },
      { keywords: ['婚', '结婚', '婚礼'], emoji: '💍' },
      { keywords: ['孩子', '教育', '学习'], emoji: '📚' },
      { keywords: ['吃', '美食', '火锅'], emoji: '🍜' },
      { keywords: ['存钱', '基金', '理财'], emoji: '💰' },
    ];
    for (const item of emojiMap) {
      if (item.keywords.some(kw => name && name.includes(kw))) {
        return item.emoji;
      }
    }
    return '🎯';
  },

  /**
   * 跳转到目标详情
   */
  goToDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/detail/detail?goalId=${id}` });
  },

  /**
   * 跳转到创建目标页
   */
  goToCreate() {
    wx.navigateTo({ url: '/pages/create/create' });
  },

  /**
   * 跳转到加入目标页
   */
  goToJoin() {
    wx.navigateTo({ url: '/pages/join/join' });
  },

  /**
   * 获取用户头像和昵称（微信要求用户主动触发）
   */
  onGetUserProfile() {
    wx.getUserProfile({
      desc: '用于展示您的昵称和头像',
      success: (res) => {
        const userInfo = res.userInfo;
        const app = getApp();
        app.globalData.userInfo = userInfo;
        this.setData({ userInfo });

        if (app.globalData.openid) {
          upsertUser(app.globalData.openid, userInfo);
        }
      },
      fail: () => {
        wx.showToast({ title: '需要授权才能显示头像', icon: 'none' });
      },
    });
  },
});
