---
title: 用户系统 — 执行摘要
target: c9eaf90 U0 脚手架完成（两表 schema 已推送数据库）
date: 2026-12-08
status: U0 完成 ✅，待启动 U1
---

# 用户系统 — 精简版

> 仅保留决策结论与实施任务。已定决策与已消解风险从正文移除。

---

## 一、现状

- **代码位置**：`src/lib/db/schema.ts` + `src/lib/auth/definitions.ts` + `src/lib/auth/dal.ts` + `src/lib/auth/otp.ts`
- 两表已推送数据库：`auth_credential`（9 列）+ `user_info`（7 列）
- 依赖已就位：mysql2、ioredis、drizzle-orm、zod v4、drizzle-kit
- 环境：本地 MySQL 8.x + Redis 7（直连 `127.0.0.1:3306` + `6379`，无 Docker）
- 尚未开始：注册/登录 UI、Server Action、Session 中间件、找回密码页面

---

## 二、最终决策一览

| 决策 | 结论 |
|---|---|
| 凭据方案 | 邮箱**或**手机 + 密码；用户名 → 显示名 |
| 哈希算法 | node:crypto argon2id（m=19456/t=2/p=1，PHC 编码串） |
| 会话方案 | Redis 服务端会话（sid cookie，7 天滑动，可撤销） |
| 会话时长 | 7 天滑动；「记住我」P2 |
| 邮箱验证 | 注册 OTP 即验证（mock 通道）；换绑 P2 |
| 找回密码 | `/recover`（邮箱/手机 + OTP → 新密码，全端会话失效） |
| 手机绑定 | 注册软提示 + 账户服务前硬门 |
| 验证码通道 | 开发期全 mock（`OTP_PROVIDER=mock`），真实通道就绪即接 |
| 资质 / 第三方登录 | 移出项目（运营侧自理）；代码仅技术预留（`user_identities` sketch） |
| 限流方案 | Redis INCR + EXPIRE 分桶（登录 / OTP 发送） |

---

## 三、实施计划（五阶段，串行依赖 U0→U1→{U2,U3}→U4→U5）

| 阶段 | 任务 | 交付物 | 验收 |
|---|---|---|---|
| **U0 脚手架** | 装依赖；`docker-compose.yml`（可选）；`drizzle.config.ts`；`.env.example` + `.env.local`；`.gitignore` | 可 `next build` 空骨架 + 数据库两张表就绪 | tsc / lint / build 绿 ✅  |
| **U1 数据层** | `lib/db/*`（schema + mysql client + 迁移）；`lib/auth/*`（password + dal） | 库模块齐 | 冒烟脚本：hash→verify、CRUD 往返、OTP mock 发验 |
| **U2 注册流** | `(auth)` layout；`RegisterForm`（Tab: 邮箱/手机）；`actions/signup`（校验→查重→OTP→hash→建用户→session→redirect） | 注册全通 | 浏览器全流程：空提交 / 短密码 / 重名 / 验证码错误 + 成功自动登录 |
| **U3 登录/退出/守卫** | `LoginForm`；`RecoverForm` + `/recover`；`actions/login|logout|resetPassword`；`src/proxy.ts`（matcher 三路由、`?next=` 重定向） | 会话闭环 | 正确/错误/banned 登录；退出；找回密码（发码→新密码→旧会话失效）；`?next=` 合法/非法；直连 `/account` 深链 |
| **U4 全局登录态** | `UserProvider` + Suspense；Nav 两态改造 + `UserMenu`；console 基线核查 | 站级登录态 | Nav 两态无偏移；首页 shell 静态（build 输出核查）；console error+warn 基线 |
| **U5 `/account` + 打磨** | `/account` 最小页（身份摘要 + 修改密码 + 手机绑定 + 退出）；视觉/a11y 收尾 | MVP 收口 | lint/tsc/build；视觉 390/360/1440；`docs/` 截图基线 |

> 依赖链：U0 → U1 → {U2, U3} → U4 → U5。每阶段收口提交。

---

## 四、数据库 schema（两表关系）

| 表 | 用途 | 关键字段 |
|---|---|---|
| `auth_credential` | 注册/登录核心 | `id`, `user_key`（邮箱/手机/OAuth，UNIQUE）, `user_type`, `provider`, `password_hash`, `login_count`, `last_login_at`, `status`, `created_at` |
| `user_info` | 用户信息 | `id`, `auth_id`（FK→auth_credential.id, UNIQUE）, `username`（display name）, `status`, `role`, `extra`(JSON), `created_at` |

**关系**：auth_credential 1:1 user_info，外键 `auth_id` 级联删除。

**user_key 格式**：邮箱 `'name@example.com'` / 手机 `'+8613800138000'` / OAuth `'{provider}:{oid}'`。

---

## 五、安全要求（实施时遵守）

- **Cookie**：`aion2_session` = `randomBytes(32)`，`httpOnly`、`sameSite=lax`、`secure`(生产)、`path=/`、`maxAge=7d`
- **哈希**：≥8 字符；`NFKC normalize` 后 argon2id；只存 PHC 编码串；错误不回显 hash
- **枚举防护**：登录失败统一文案；注册重名明示；OTP 验证失败 `「验证码不正确」`
- **授权**：proxy 乐观（cookie 存在性）+ action/DAL 内复验（Redis GET + `status='active'`）
- **限流**：Redis INCR + EXPIRE 分桶

---

## 六、风险（仍待验证）

| # | 风险 | 缓解 |
|---|---|---|
| R1 | 部署形态未定（MySQL/Redis 实例来源） | 本地开发完成，生产环境 U5 前定案 |
| R3 | `proxy.ts` 为 Next 16 新约定，运行时/限制待证 | 设计仅依赖 sid 存在性；不行为守卫下沉到各 page |
| R4 | cacheComponents × 会话读（全站 layout 级） | 官方专章模式成熟；U4 以 build 证据为准 |

> 已消解：better-sqlite3 原生模块 × Turbopack（MySQL/ioredis 纯 JS）、JWT 无状态撤销（Redis DEL）、外部资质/第三方登录（移交运营）。

---

## 七、里程碑

- **开放注册**：2027.01（MVP，mock 通道）
- 手机注册通道：Q2 后（短信资质，运营侧自理）
- 第三方登录：P2 后（技术预留 `user_identities`）

---

*与 plan.md 关系：plan.md = 全站 SSOT；本文 = 用户系统 SSOT。全站里程碑记 plan.md，用户系统实施细节、决策、阶段进度记本文。*
