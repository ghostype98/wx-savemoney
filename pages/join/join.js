// pages/join/join.js - 加入目标页
const { fenToYuan } = require('../../utils/format');
const { calcProgress, calcRemainingDays } = require('../../utils/calc');

Page({
  data: {
    inviteCode: '',        // 6位邀请码输入
    previewGoal: null,     // 预览目标信息
    previewing: false,     // 正在查询预览
    joining: false,        // 正在加入
  },

  onLoad(options) {
    // 支持从分享链接携带邀请码
    if (options.inviteCode) {
      this.setData({ inviteCode: options.inviteCode });
      this.queryGoalByCode();
    }
  },

  onInviteCodeInput(e) {
    const val = e.detail.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    this.setData({ inviteCode: val });
    // 6位后自动查询
    if (val.length === 6) {
      this.queryGoalByCode();
    } else {
      this.setData({ previewGoal: null });
    }
  },

  /**
   * 根据邀请码查询目标预览
   */
  async queryGoalByCode() {
    const { inviteCode } = this.data;
    if (!inviteCode || inviteCode.length < 6) {
      wx.showToast({ title: '请输入6位邀请码', icon: 'none' });
      return;
    }

    this.setData({ previewing: true, previewGoal: null });
    wx.showLoading({ title: '查询中...', mask: false });

    try {
      // 通过数据库直接查询（目标可公开查询）
      const result = await wx.cloud.database()
        .collection('goals')
        .where({ inviteCode: inviteCode.toUpperCase() })
        .limit(1)
        .get();

      wx.hideLoading();

      if (!result.data || result.data.length === 0) {
        wx.showToast({ title: '邀请码无效', icon: 'none' });
        this.setData({ previewing: false, previewGoal: null });
        return;
      }

      const goal = result.data[0];
      const previewGoal = {
        _id: goal._id,
        name: goal.name,
        inviteCode: goal.inviteCode,
        totalAmountYuan: fenToYuan(goal.totalAmount),
        savedAmountYuan: fenToYuan(goal.savedAmount),
        progress: calcProgress(goal.savedAmount, goal.totalAmount),
        remainingDays: calcRemainingDays(goal.deadline),
        deadline: goal.deadline,
        memberCount: (goal.members || []).length,
        status: goal.status,
        isCompleted: goal.status === 'completed',
        isArchived: goal.status === 'archived',
        imageUrl: goal.imageUrl || '',
      };

      this.setData({ previewGoal, previewing: false });
    } catch (err) {
      wx.hideLoading();
      console.error('查询目标失败', err);
      wx.showToast({ title: '查询失败，请重试', icon: 'none' });
      this.setData({ previewing: false });
    }
  },

  /**
   * 确认加入目标
   */
  async onJoin() {
    const { previewGoal } = this.data;
    if (!previewGoal) return;

    if (previewGoal.isCompleted) {
      wx.showToast({ title: '该目标已完成', icon: 'none' });
      return;
    }
    if (previewGoal.isArchived) {
      wx.showToast({ title: '该目标已归档', icon: 'none' });
      return;
    }

    // 获取用户昵称和头像
    let nickName = '用户';
    let avatarUrl = '';
    const app = getApp();
    if (app.globalData.userInfo) {
      nickName = app.globalData.userInfo.nickName || '用户';
      avatarUrl = app.globalData.userInfo.avatarUrl || '';
    }

    this.setData({ joining: true });
    wx.showLoading({ title: '加入中...', mask: true });

    try {
      const result = await wx.cloud.callFunction({
        name: 'joinGoal',
        data: {
          inviteCode: this.data.inviteCode,
          nickName,
          avatarUrl,
        },
      });

      wx.hideLoading();

      if (!result.result || !result.result.success) {
        const msg = (result.result && result.result.message) || '加入失败';
        wx.showToast({ title: msg, icon: 'none' });
        this.setData({ joining: false });
        return;
      }

      const { goalId, alreadyJoined } = result.result;

      wx.showModal({
        title: alreadyJoined ? '您已是成员' : '🎉 加入成功',
        content: alreadyJoined
          ? `您已经是「${previewGoal.name}」的成员了`
          : `成功加入「${previewGoal.name}」，一起为目标加油！`,
        showCancel: false,
        confirmText: '查看目标',
        success: () => {
          wx.redirectTo({ url: `/pages/detail/detail?goalId=${goalId}` });
        },
      });
    } catch (err) {
      wx.hideLoading();
      console.error('加入目标失败', err);
      wx.showToast({ title: '网络异常，请重试', icon: 'none' });
      this.setData({ joining: false });
    }
  },
});
