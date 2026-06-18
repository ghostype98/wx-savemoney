// app.js - 全局入口文件

let localConfig = {};
try {
  localConfig = require('./config.local.js');
} catch (e) {
  // 使用 config.example.js 中的占位配置
}

App({
  globalData: {
    userInfo: null,
    openid: null,
    isCloudInited: false,
    cloudEnvId: localConfig.cloudEnvId || 'your-cloud-env-id',
  },

  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      return;
    }

    wx.cloud.init({
      env: this.globalData.cloudEnvId,
      traceUser: true,
    });
    this.globalData.isCloudInited = true;

    this.doLogin();
  },

  /**
   * 执行登录流程，获取 openid
   */
  async doLogin() {
    try {
      const loginResult = await wx.cloud.callFunction({ name: 'getOpenid' });
      if (loginResult && loginResult.result && loginResult.result.openid) {
        this.globalData.openid = loginResult.result.openid;
      }
    } catch (err) {
      console.warn('获取 openid 失败，请确认 getOpenid 云函数已部署', err);
    }
  },

  /**
   * 获取用户 openid（Promise 封装，方便页面调用）
   * @returns {Promise<string>}
   */
  getOpenid() {
    return new Promise((resolve, reject) => {
      if (this.globalData.openid) {
        resolve(this.globalData.openid);
        return;
      }
      // 等待登录完成
      const timer = setInterval(() => {
        if (this.globalData.openid) {
          clearInterval(timer);
          resolve(this.globalData.openid);
        }
      }, 100);
      // 超时处理
      setTimeout(() => {
        clearInterval(timer);
        reject(new Error('获取 openid 超时'));
      }, 5000);
    });
  },
});
