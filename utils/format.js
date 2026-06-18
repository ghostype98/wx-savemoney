// utils/format.js - 格式化工具函数

/**
 * 将金额（分）转换为元的字符串
 * @param {number} fen - 金额（分，整数）
 * @param {number} [decimals=2] - 保留小数位数
 * @returns {string} 格式化后的金额字符串，如 "1,234.56"
 */
function fenToYuan(fen, decimals = 2) {
  if (fen === null || fen === undefined || isNaN(fen)) return '0.00';
  const yuan = fen / 100;
  return yuan.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * 将金额（分）转换为元的数字
 * @param {number} fen - 金额（分）
 * @returns {number} 元金额（保留2位小数）
 */
function fenToYuanNumber(fen) {
  if (!fen) return 0;
  return Math.round(fen) / 100;
}

/**
 * 将元转换为分（整数）
 * @param {number|string} yuan - 金额（元）
 * @returns {number} 金额（分，整数）
 */
function yuanToFen(yuan) {
  if (!yuan) return 0;
  return Math.round(parseFloat(yuan) * 100);
}

/**
 * 格式化日期
 * @param {Date|string|number} date - 日期对象/字符串/时间戳
 * @param {string} [format='YYYY-MM-DD'] - 格式模板
 * @returns {string} 格式化后的日期字符串
 */
function formatDate(date, format = 'YYYY-MM-DD') {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');

  return format
    .replace('YYYY', year)
    .replace('MM', month)
    .replace('DD', day)
    .replace('HH', hours)
    .replace('mm', minutes)
    .replace('ss', seconds);
}

/**
 * 格式化相对时间（如：刚刚、3分钟前、2小时前、昨天）
 * @param {Date|string|number} date - 目标时间
 * @returns {string} 相对时间描述
 */
function formatRelativeTime(date) {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';

  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const diffSeconds = Math.floor(diff / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSeconds < 60) return '刚刚';
  if (diffMinutes < 60) return `${diffMinutes}分钟前`;
  if (diffHours < 24) return `${diffHours}小时前`;
  if (diffDays === 1) return '昨天';
  if (diffDays < 7) return `${diffDays}天前`;
  return formatDate(d, 'MM-DD');
}

/**
 * 格式化剩余天数文案
 * @param {number} days - 剩余天数
 * @returns {string} 文案描述
 */
function formatRemainingDays(days) {
  if (days <= 0) return '已截止';
  if (days === 1) return '最后1天';
  if (days <= 7) return `还剩${days}天`;
  if (days <= 30) return `还剩${days}天`;
  const weeks = Math.floor(days / 7);
  const remainDays = days % 7;
  if (remainDays === 0) return `还剩${weeks}周`;
  return `还剩${days}天`;
}

/**
 * 生成随机邀请码（6位大写字母+数字）
 * @returns {string} 6位邀请码
 */
function generateInviteCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * 截断文本（超出部分显示省略号）
 * @param {string} text - 原始文本
 * @param {number} maxLength - 最大长度
 * @returns {string}
 */
function truncateText(text, maxLength = 10) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

/**
 * 格式化百分比
 * @param {number} value - 0-100 的数值
 * @returns {string} 如 "75.5%"
 */
function formatPercent(value) {
  if (value === null || value === undefined) return '0%';
  return `${Math.min(100, Math.max(0, value)).toFixed(1)}%`;
}

module.exports = {
  fenToYuan,
  fenToYuanNumber,
  yuanToFen,
  formatDate,
  formatRelativeTime,
  formatRemainingDays,
  generateInviteCode,
  truncateText,
  formatPercent,
};
