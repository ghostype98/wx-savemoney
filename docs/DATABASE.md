# 云数据库设计

## 集合说明

### goals（存钱目标）

| 字段 | 类型 | 说明 |
|------|------|------|
| `_id` | string | 自动生成 |
| `creatorId` | string | 创建者 openid |
| `name` | string | 目标名称 |
| `imageUrl` | string | 云存储 fileID（可选） |
| `totalAmount` | number | 目标总金额（**分**） |
| `savedAmount` | number | 已存金额（**分**） |
| `deadline` | string | 截止日期 `YYYY-MM-DD` |
| `splitMode` | string | `equal` / `ratio` / `custom` |
| `members` | array | 成员列表，见下方 |
| `status` | string | `active` / `completed` / `archived` |
| `inviteCode` | string | 6 位邀请码 |
| `createdAt` | date | 创建时间 |
| `updatedAt` | date | 更新时间 |

**members 元素结构：**

```json
{
  "openid": "xxx",
  "nickName": "昵称",
  "avatarUrl": "头像URL",
  "ratio": 50,
  "customAmount": null
}
```

### records（存入记录）

| 字段 | 类型 | 说明 |
|------|------|------|
| `goalId` | string | 关联目标 ID |
| `userId` | string | 存入者 openid |
| `nickName` | string | 昵称 |
| `avatarUrl` | string | 头像 |
| `amount` | number | 存入金额（**分**） |
| `note` | string | 备注 |
| `createdAt` | date | 存入时间 |

### users（用户信息缓存）

| 字段 | 类型 | 说明 |
|------|------|------|
| `_id` | string | 等于 openid |
| `nickName` | string | 昵称 |
| `avatarUrl` | string | 头像 |
| `updatedAt` | date | 更新时间 |

## 推荐索引

在云开发控制台为以下字段创建索引：

**goals**
- `inviteCode`（唯一）
- `members.openid` + `status` + `updatedAt`（复合，用于首页列表）
- `updatedAt`（降序）

**records**
- `goalId` + `createdAt`（复合）
- `userId` + `createdAt`（复合，统计页）

## 权限建议（开发阶段）

| 集合 | 读 | 写 |
|------|----|----|
| goals | 所有用户可读（便于邀请码预览） | 仅创建者/云函数 |
| records | 仅成员可读 | 仅云函数 |
| users | 仅本人 | 仅本人 |

> 生产环境建议收紧 `goals` 读权限，邀请码预览改走云函数。

## 云存储

- 目录：`goal-images/`
- 用途：目标封面图
- 权限：所有用户可读，仅创建者可写
