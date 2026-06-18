// pages/create/create.js - 创建目标页
const { yuanToFen, fenToYuan } = require('../../utils/format');
const { calcDailyTotal, calcDailyPerPerson, calcRemainingDays } = require('../../utils/calc');

Page({
  data: {
    // 步骤控制：1/2/3
    currentStep: 1,
    // 步骤1：基础信息
    form: {
      name: '',
      imageUrl: '',         // 云存储路径
      localImagePath: '',   // 本地临时路径（用于预览）
      totalAmount: '',      // 元（字符串，方便输入）
      deadline: '',         // YYYY-MM-DD
    },
    // 步骤2：分摊设置
    splitMode: 'equal',     // equal / ratio / custom
    splitModes: [
      { key: 'equal', label: '平均分摊', desc: '所有成员平均分担' },
      { key: 'ratio', label: '按比例', desc: '自定义各成员出资比例' },
      { key: 'custom', label: '固定金额', desc: '各成员固定存入金额' },
    ],
    // 成员列表（当前仅含创建者自身，后续可邀请）
    members: [],
    // 预览每人每日应存（元）
    previewDaily: [],
    dailyTotalPreview: 0,
    // 日期选择器最小值
    minDate: '',
    // 提交状态
    submitting: false,
    uploadingImage: false,
  },

  onLoad() {
    // 设置日期最小值为明天
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const minDate = tomorrow.toISOString().split('T')[0];
    this.setData({ minDate });

    // 初始化成员（仅创建者）
    this._initMembers();
  },

  /**
   * 初始化成员列表，包含当前用户
   */
  async _initMembers() {
    const app = getApp();
    let nickName = '我';
    let avatarUrl = '';
    if (app.globalData.userInfo) {
      nickName = app.globalData.userInfo.nickName || '我';
      avatarUrl = app.globalData.userInfo.avatarUrl || '';
    }
    this.setData({
      members: [{
        openid: 'self',
        nickName,
        avatarUrl,
        ratio: 100,
        customAmount: '',
      }],
    });
  },

  // ==================== 步骤1：基础信息 ====================

  onNameInput(e) {
    this.setData({ 'form.name': e.detail.value });
  },

  onAmountInput(e) {
    this.setData({ 'form.totalAmount': e.detail.value });
    this._updatePreview();
  },

  onDeadlineChange(e) {
    this.setData({ 'form.deadline': e.detail.value });
    this._updatePreview();
  },

  /**
   * 上传目标图片
   */
  async onChooseImage() {
    try {
      const res = await wx.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        maxDuration: 30,
        camera: 'back',
      });

      if (res.tempFiles && res.tempFiles.length > 0) {
        const tempFilePath = res.tempFiles[0].tempFilePath;
        this.setData({
          'form.localImagePath': tempFilePath,
          uploadingImage: true,
        });

        // 上传到云存储
        const ext = tempFilePath.split('.').pop() || 'jpg';
        const cloudPath = `goal-images/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

        const uploadResult = await wx.cloud.uploadFile({
          cloudPath,
          filePath: tempFilePath,
        });

        this.setData({
          'form.imageUrl': uploadResult.fileID,
          uploadingImage: false,
        });

        wx.showToast({ title: '图片上传成功', icon: 'success' });
      }
    } catch (err) {
      this.setData({ uploadingImage: false });
      if (err.errMsg && err.errMsg.includes('cancel')) return;
      console.error('图片上传失败', err);
      wx.showToast({ title: '图片上传失败', icon: 'none' });
    }
  },

  /**
   * 步骤1验证并跳到步骤2
   */
  goToStep2() {
    const { name, totalAmount, deadline } = this.data.form;

    if (!name || !name.trim()) {
      wx.showToast({ title: '请填写目标名称', icon: 'none' });
      return;
    }
    const amount = parseFloat(totalAmount);
    if (!totalAmount || isNaN(amount) || amount <= 0) {
      wx.showToast({ title: '请填写有效的目标金额', icon: 'none' });
      return;
    }
    if (amount > 9999999) {
      wx.showToast({ title: '目标金额不能超过9999999元', icon: 'none' });
      return;
    }
    if (!deadline) {
      wx.showToast({ title: '请选择截止日期', icon: 'none' });
      return;
    }
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    if (new Date(deadline) <= now) {
      wx.showToast({ title: '截止日期不能是今天或过去', icon: 'none' });
      return;
    }

    this._updatePreview();
    this.setData({ currentStep: 2 });
  },

  // ==================== 步骤2：分摊设置 ====================

  onSelectSplitMode(e) {
    const mode = e.currentTarget.dataset.mode;
    this.setData({ splitMode: mode }, () => {
      this._updatePreview();
    });
  },

  onRatioInput(e) {
    const idx = e.currentTarget.dataset.idx;
    const value = parseInt(e.detail.value) || 0;
    const members = [...this.data.members];
    members[idx].ratio = value;
    this.setData({ members }, () => {
      this._updatePreview();
    });
  },

  onCustomAmountInput(e) {
    const idx = e.currentTarget.dataset.idx;
    const members = [...this.data.members];
    members[idx].customAmount = e.detail.value;
    this.setData({ members }, () => {
      this._updatePreview();
    });
  },

  /**
   * 更新每日应存预览
   */
  _updatePreview() {
    const { form, splitMode, members } = this.data;
    const totalAmountFen = yuanToFen(parseFloat(form.totalAmount) || 0);
    const dailyTotal = calcDailyTotal(totalAmountFen, 0, form.deadline);

    // 构建用于计算的成员对象
    const membersForCalc = members.map(m => ({
      openid: m.openid,
      ratio: parseInt(m.ratio) || 0,
      customAmount: m.customAmount ? yuanToFen(parseFloat(m.customAmount)) : null,
    }));

    const perPerson = calcDailyPerPerson(dailyTotal, membersForCalc, splitMode);

    this.setData({
      dailyTotalPreview: dailyTotal,
      dailyTotalPreviewStr: dailyTotal.toFixed(2),
      previewDaily: perPerson.map((p, idx) => ({
        ...p,
        nickName: members[idx] ? members[idx].nickName : '成员',
        amountStr: p.amount.toFixed(2),
      })),
    });
  },

  /**
   * 步骤2验证并跳到步骤3
   */
  goToStep3() {
    const { splitMode, members } = this.data;

    if (splitMode === 'ratio') {
      const totalRatio = members.reduce((sum, m) => sum + (parseInt(m.ratio) || 0), 0);
      if (totalRatio !== 100) {
        wx.showToast({ title: `比例之和应为100，当前为${totalRatio}`, icon: 'none' });
        return;
      }
    }

    if (splitMode === 'custom') {
      const hasZero = members.some(m => !m.customAmount || parseFloat(m.customAmount) <= 0);
      if (hasZero) {
        wx.showToast({ title: '请为每位成员填写固定金额', icon: 'none' });
        return;
      }
    }

    this._updatePreview();
    this.setData({ currentStep: 3 });
  },

  // ==================== 步骤3：确认创建 ====================

  /**
   * 返回上一步
   */
  goBack() {
    if (this.data.currentStep > 1) {
      this.setData({ currentStep: this.data.currentStep - 1 });
    } else {
      wx.navigateBack();
    }
  },

  /**
   * 提交创建目标
   */
  async onSubmit() {
    const { form, splitMode, members } = this.data;

    if (this.data.submitting) return;
    this.setData({ submitting: true });
    wx.showLoading({ title: '创建中...', mask: true });

    try {
      const totalAmountFen = yuanToFen(parseFloat(form.totalAmount));

      // 构建成员数据（排除 self 占位符，云函数会自动添加创建者）
      const membersData = members
        .filter(m => m.openid !== 'self')
        .map(m => ({
          openid: m.openid,
          nickName: m.nickName,
          avatarUrl: m.avatarUrl || '',
          ratio: parseInt(m.ratio) || 50,
          customAmount: m.customAmount ? yuanToFen(parseFloat(m.customAmount)) : null,
        }));

      const result = await wx.cloud.callFunction({
        name: 'createGoal',
        data: {
          name: form.name.trim(),
          imageUrl: form.imageUrl,
          totalAmount: totalAmountFen,
          deadline: form.deadline,
          splitMode,
          members: membersData,
        },
      });

      wx.hideLoading();

      if (!result.result || !result.result.success) {
        const msg = (result.result && result.result.message) || '创建失败';
        wx.showToast({ title: msg, icon: 'none' });
        this.setData({ submitting: false });
        return;
      }

      const { goalId, inviteCode } = result.result;

      // 提示邀请码并跳转详情
      wx.showModal({
        title: '🎉 目标创建成功',
        content: `邀请码：${inviteCode}\n可以分享给伙伴加入！`,
        showCancel: false,
        confirmText: '查看目标',
        success: () => {
          // 替换当前页面，跳到详情
          wx.redirectTo({ url: `/pages/detail/detail?goalId=${goalId}` });
        },
      });
    } catch (err) {
      wx.hideLoading();
      console.error('创建目标失败', err);
      wx.showToast({ title: '网络异常，请重试', icon: 'none' });
      this.setData({ submitting: false });
    }
  },
});
