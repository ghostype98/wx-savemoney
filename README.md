# 一起存钱 wx-savemoney

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

多人目标存钱微信小程序。支持创建共同储蓄目标、邀请码加入、每日应存计算、存入记录与统计排行，基于**微信云开发**（云函数 + 云数据库 + 云存储）。

## 功能特性

- **创建目标** — 三步向导：基础信息 → 分摊模式 → 确认创建
- **邀请加入** — 6 位邀请码，支持分享链接带参
- **存入记录** — 自定义数字键盘，原子更新目标进度
- **统计排行** — 成员贡献榜、30 日趋势、成就徽章
- **分摊模式** — 平均 / 按比例 / 固定金额

## 技术栈

- 微信小程序原生（WXML / WXSS / JS）
- 微信云开发（Cloud Base）
- 云函数：`createGoal` / `joinGoal` / `addRecord` / `getGoalDetail` / `getOpenid`

## 项目结构

```
wx-savemoney/
├── app.js / app.json / app.wxss
├── pages/
│   ├── index/      # 首页：我的目标列表
│   ├── detail/     # 目标详情
│   ├── deposit/    # 存入页
│   ├── stats/      # 统计排行
│   ├── create/     # 创建目标
│   └── join/       # 加入目标
├── cloudfunctions/ # 云函数
├── utils/          # calc / format / db
├── images/         # TabBar 图标
├── docs/           # 数据库设计文档
└── scripts/        # 工具脚本
```

## 快速开始

### 1. 准备工作

- 安装 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
- 注册小程序，开通**云开发**环境
- Node.js 14+（上传云函数时需要）

### 2. 导入项目

1. 微信开发者工具 → 导入项目 → 选择本目录
2. 修改 `project.config.json` 中的 `appid` 为你的小程序 AppID
3. 修改 `app.js` 中 `wx.cloud.init({ env: 'your-cloud-env-id' })` 为你的云环境 ID

或使用本地配置（推荐，避免提交敏感信息）：

```bash
copy config.example.js config.local.js
```

编辑 `config.local.js` 填入 `cloudEnvId`，并在 `app.js` 中已自动读取。

### 3. 创建云数据库集合

在云开发控制台创建以下集合（详见 [docs/DATABASE.md](docs/DATABASE.md)）：

- `goals`
- `records`
- `users`

并创建推荐索引。

### 4. 部署云函数

在微信开发者工具中，右键每个云函数目录 → **上传并部署：云端安装依赖**：

- `cloudfunctions/createGoal`
- `cloudfunctions/joinGoal`
- `cloudfunctions/addRecord`
- `cloudfunctions/getGoalDetail`
- `cloudfunctions/getOpenid`

### 5. 生成 TabBar 图标（如缺失）

```bash
python scripts/generate_icons.py
```

### 6. 编译运行

点击开发者工具「编译」，在模拟器或真机预览。

## 页面说明

| 页面 | 路径 | 说明 |
|------|------|------|
| 首页 | `pages/index/index` | 目标列表、创建/加入入口 |
| 详情 | `pages/detail/detail` | 进度、成员、记录、存入 |
| 存入 | `pages/deposit/deposit` | 数字键盘录入金额 |
| 统计 | `pages/stats/stats` | 全局统计与排行 |
| 创建 | `pages/create/create` | 三步创建向导 |
| 加入 | `pages/join/join` | 邀请码查询与加入 |

## 全局快捷键

小程序无全局快捷键；TabBar：**首页** / **统计**。

## 金额说明

- 数据库存储单位：**分**（整数）
- 界面展示单位：**元**（保留 2 位小数）
- 转换工具见 `utils/format.js`

## 常见问题

**Q: 首页加载失败？**  
A: 确认云环境 ID 正确，云函数 `getGoalDetail` 和 `getOpenid` 已部署。

**Q: 加入页查不到邀请码？**  
A: 检查 `goals` 集合读权限；开发阶段可设为「所有用户可读」。

**Q: 图片上传失败？**  
A: 在云开发控制台开通云存储，确认 `goal-images/` 目录权限。

**Q: TabBar 图标不显示？**  
A: 运行 `python scripts/generate_icons.py` 生成图标。

## 开发说明

- 基础库建议 ≥ 2.20.0
- 云函数依赖 `wx-server-sdk ~2.6.3`
- 用户头像昵称需用户主动触发 `getUserProfile`（首页）

## License

[MIT](LICENSE)
