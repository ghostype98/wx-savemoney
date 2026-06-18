// pages/deposit/deposit.js - 存入提交页
const { fenToYuan, yuanToFen } = require('../../utils/format');

Page({
  data: {
    goalId: '',
    goalName: '',
    dailyTotal: 0,          // 今日建议存入（元）
    inputAmount: '',         // 用户输入的金额字符串
    note: '',                // 备注
    submitting: false,
    // 数字键盘配置
    showKeyboard: true,
  },

  onLoad(options) {
    const { goalId, goalName, dailyTotal } = options;
    this.setData({
      goalId: goalId || '',
      goalName: decodeURIComponent(goalName || ''),
      dailyTotal: parseFloat(dailyTotal || 0),
      dailyTotalStr: parseFloat(dailyTotal || 0).toFixed(2),
    });
  },

  /**
   * 数字键盘：点击数字
   */
  onKeyPress(e) {
    const key = e.currentTarget.dataset.key;
    let current = this.data.inputAmount;

    if (key === 'del') {
      // 删除最后一个字符
      current = current.slice(0, -1);
    } else if (key === '.') {
      // 已有小数点则不再添加
      if (current.includes('.')) return;
      // 不允许以小数点开头
      if (current === '') current = '0';
      current += '.';
    } else {
      // 防止输入超过最大值（99999元 = 9999900分）
      if (parseFloat(current + key) > 99999) return;
      // 限制小数点后两位
      if (current.includes('.')) {
        const decimalPart = current.split('.')[1];
        if (decimalPart && decimalPart.length >= 2) return;
      }
      // 去除前导0（但允许 "0."）
      if (current === '0' && key !== '.') {
        current = key;
      } else {
        current += key;
      }
    }

    this.setData({ inputAmount: current });
  },

  /**
   * 点击「建议金额」快速填入
   */
  fillSuggestion() {
    const amount = this.data.dailyTotal.toFixed(2);
    this.setData({ inputAmount: amount });
  },

  /**
   * 备注输入
   */
  onNoteInput(e) {
    this.setData({ note: e.detail.value });
  },

  /**
   * 确认存入
   */
  async onSubmit() {
    const { goalId, inputAmount, note } = this.data;

    // 校验金额
    const amount = parseFloat(inputAmount);
    if (!inputAmount || isNaN(amount) || amount <= 0) {
      wx.showToast({ title: '请输入有效金额', icon: 'none' });
      return;
    }
    if (amount > 99999) {
      wx.showToast({ title: '单次存入不能超过99999元', icon: 'none' });
      return;
    }

    // 转为分（整数）
    const amountFen = yuanToFen(amount);

    this.setData({ submitting: true });
    wx.showLoading({ title: '提交中...', mask: true });

    try {
      const result = await wx.cloud.callFunction({
        name: 'addRecord',
        data: {
          goalId,
          amount: amountFen,
          note: note.trim(),
        },
      });

      wx.hideLoading();

      if (!result.result || !result.result.success) {
        const msg = (result.result && result.result.message) || '存入失败';
        wx.showToast({ title: msg, icon: 'none' });
        this.setData({ submitting: false });
        return;
      }

      // 成功动画
      const { newSavedAmount, isCompleted } = result.result;
      const newSavedYuan = fenToYuan(newSavedAmount);

      wx.showModal({
        title: isCompleted ? '🎉 目标达成！' : '✅ 存入成功',
        content: isCompleted
          ? `恭喜！目标已完成！共存入 ¥${newSavedYuan}`
          : `已存入 ¥${fenToYuan(amountFen)}，继续加油！`,
        showCancel: false,
        confirmText: '查看详情',
        success: () => {
          wx.navigateBack();
        },
      });
    } catch (err) {
      wx.hideLoading();
      console.error('存入失败', err);
      wx.showToast({ title: '网络异常，请重试', icon: 'none' });
      this.setData({ submitting: false });
    }
  },
});
