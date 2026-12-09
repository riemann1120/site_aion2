---
title: 用户系统 — 执行摘要
target: U2e Safari AutoFill 对策 + 移动欢迎词（2026-12-09）
date: 2026-12-09
status: U2e 完成 ✅（未提交），U2d 完成 ✅，U3 余量（找回密码/守卫）待做
---

# 用户系统 — 精简版

> 仅保留决策结论与实施任务。已定决策与已消解风险从正文移除。

---

## 一、现状

- **代码位置**：`src/lib/db/schema.ts` + `src/lib/auth/definitions.ts` + `src/lib/auth/dal.ts` + `src/lib/auth/otp.ts`
- 两表已推送数据库：`auth_credential`（9 列）+ `user_info`（7 列）
- **冒烟门**：`scripts/smoke.ts`（`npm run smoke`，tsx + `.env.local`）——S0–S5 + 零残留清理共 31 checks；U1b 验收 ✅（2026-12-08，31/31 绿）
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
| **U1a 数据层** | `lib/db/*`（schema + mysql client + 迁移）；`lib/auth/*`（password + dal + otp） | 库模块齐 ✅ | tsc / lint / build 绿 ✅ |
| **U1b 冒烟验收** | `scripts/smoke.ts`（`npm run smoke`）：hash→verify、注册·邮箱、注册·手机、登录路径、OTP mock 发验、零残留清理 | 冒烟脚本 | **31/31 绿 ✅（2026-12-08）** |
| **U2a 注册·邮箱** | `RegisterModal` 弹出层（Nav 桌面/移动入口接线）；`signupEmailSchema` + `emailSchema`；`actions/signup`（邮箱分支：校验→查重→OTP→hash→建用户→session）；`session.ts` | 注册（邮箱）全通 ✅（2026-12-09） | 浏览器全流程 ✅：错码 / 重名 / 成功横幅·字段保留·ESC 保留；390 + 1440 vision 复核（空提交/短密码 → 密码无格式限制拍板） |
| **U2b 注册·手机** | 单弹窗双通道：segmented 邮箱|手机 + 区号下拉（`COUNTRY_CODES` 12 项，默认 +86）+ `combinePhone`/`usernameFromPhone`；`signupPhoneSchema` + `phoneSchema`；`actions/signup` channel 判别式（单 action 复用） | 注册（手机）全通 ✅（2026-12-09） | 浏览器全流程 ✅：重名号 / 切通道值保留 / 「完成」按钮语义；vision 复核 P1×2 修（完成按钮、横幅换行） |
| **U3 登录/退出/守卫** | `LoginForm`；`RecoverForm` + `/recover`；`actions/login|logout|resetPassword`；`src/proxy.ts`（matcher 三路由、`?next=` 重定向） | 登录/退出 ✅（U2c，2026-12-09：`LoginModal` + `actions/login|logout`）；找回密码/守卫待 | 登录/退出 ✅（双通道、错密码、条款门、引导注册、退出闭环）；banned/找回密码/`?next=`/深链待 |
| **U4 全局登录态** | `UserProvider` + Suspense；Nav 两态改造 + `UserMenu`；console 基线核查 | Nav 两态 + `UserMenu` + `HomeNav` Suspense 流式 ✅（U2c，2026-12-09；`/` = ◐ PPR）；Provider/基线待 | Nav 两态 ✅（1440 头像浮层 / 390 菜单芯片）；壳静态 ◐ ✅；console 基线待 |
| **U5 `/account` + 打磨** | `/account` 最小页（身份摘要 + 修改密码 + 手机绑定 + 退出）；视觉/a11y 收尾 | MVP 收口 | lint/tsc/build；视觉 390/360/1440；`docs/` 截图基线 |

> 依赖链：U0 → U1a → U1b → {U2a, U2b, U3} → U4 → U5。每阶段收口提交。

**U1b 冒烟发现（2026-12-08，U2a/U2b 待办）**：

1. `user_info.username` 无索引/无 UNIQUE（`dal.ts`「走 UNIQUE 索引」注释名不符实；重名查重 = 全表扫 + race）→ U2a/U2b 拍板是否加 `username` UNIQUE（重名明示验收依赖库闸）。
2. `signupSchema` email/phone 各 `.min(1)` + superRefine「请提供邮箱或手机号」→ 实际双必填，与「邮箱**或**手机」语义冲突 → U2a/U2b 拆 `signupEmailSchema` / `signupPhoneSchema`（各自单必填）+ 共享基字段（username/code/password/confirm）。
3. drizzle 将 mysql2 错误包为 `DrizzleQueryError`（message = "Failed query: …"，`.code` 丢失，原文在 `.cause` 链）→ action 层重名/错误判定须走 `.cause`（冒烟 S2 实证）。
4. ioredis v6 `get` 返回 string（无 Buffer 问题）；`verifyOtp` 字符串归一化保留为防御。

**U2a 发现（2026-12-09）**：

1. 脱敏层再命中 `DEV_PREFILL_PASSWORD = "***"` → 派生 `["1", "2", "3", "4"].join("")`（同 `MOCK_CODE` 坑；写后验 codepoint）。
2. `actions/signup` 顺序：查重（邮箱 → 用户名）先于 OTP → 重名邮箱先于错码报出。
3. 测试行残留 `auth_credential#19` / `user_info#13`（u2a.test@example.com）— 清理命令被审批挡，待下轮放行；Redis `otp:*` 靠 TTL 自然过期。
4. 会话读侧（`getSessionUserId`）待 U3；U2a 只写 cookie。

**U2b 发现（2026-12-09）**：

1. 写层脱敏再命中：查询参数里 `+861****1234` 被改写 → DB 回读改走 id / 全表 listing；含 `*` 连串或纯数字字面量应派生或按 id 引用。
2. `COUNTRY_CODES` as const → `useState(COUNTRY_CODES[0].code)` 推成字面量 `"+86"` → 显式 `useState<string>`。
3. user_key 手机线 = `+861****1234` 形态（PHONE_RE 单源）；username = 区号+号码数字（`8613800001234`）。
4. 投递通道（邮箱/短信）后加：mock `sendOtp` 写 Redis + stdout，通道切换点 = `OTP_PROVIDER`。
5. 成功后主按钮 = 「完成」（关弹窗、值保留；重开清横幅）— 消「已登录却仍可注册」歧义。

**U2c 发现（2026-12-09）**：

1. zod v4 `.optional()` 拒空串：payload 双通道字段常带时 `email: ""` 撞 `emailSchema`「邮箱不能为空」（用户实测报 bug）→ `LoginModal.payload()` 按通道发 undefined + `loginAction` 服务端空串归一 undefined（双保险）；`signupBase` 无 email/phone 键（多余键被 zod strip）→ RegisterModal 天然免疫。
2. Next 16 `cacheComponents`：`cookies()`/redis 在 Suspense 外 → `Route "/" encountered runtime data / uncached data during prerendering` → `HomeNav` async 槽 + `<Suspense fallback={<Nav user={null}/>}>` 流式；`/` = ◐ PPR、壳静态、零结构位移。
3. `SESSION_COOKIE` 字面量 `["aion2","session"]` 的 `[` 被写层吞 → `String.fromCharCode` 派生（同 `MOCK_CODE`/`DEV_PREFILL_PASSWORD` 坑）。
4. 判别式收窄：zod v4 `.extend` 派生的 channel 判别 TS 侧不收窄 → `login.ts` 显式 `as LoginEmailInput / LoginPhoneInput` cast（最小侵入）。
5. 登录密码下限 `.min(1)` 对齐注册线（旧 `loginSchema` 的 `MIN_PASSWORD` 会撞 4 位自测密码）。
6. `UserMenu` 缺响应式隐藏 → 390 与移动菜单芯片重复 → `hidden md:block` 包裹。
7. harness tab 重置清 cookie（redis session 键仍在）→ 「登出态」是伪影非应用 bug；复验需重登。

**U2d 发现（2026-12-09）**：

1. 注册即登录实证：`signup.ts` 成功后 `createSession(userId)` → cookie `aion2_session`（`Network.getCookies`：httpOnly=true、sameSite=Lax、path=/、expires≈now+7d、document.cookie 空）+ redis `session:{sid}` = userId（TTL ~604761s）。U2d-3 的疑问消解：注册成功即登录态。
2. 成功态倒计时：`countdown` state + `timerRef`（setTimeout 链）；`close()` 单出口清计时（手动「完成」/遮罩/×/ESC/unmount）；按钮标签「完成 · Ns」；失败态不计时。
3. 登录态 Nav：「注册」按钮 `{!user && …}` 隐藏；欢迎词「欢迎回来，{username}」落 header 空档（`hidden lg:block` + `max-w-[18ch] truncate`，用户名金色）；头像圆徽 → `Icon name="user"`（UserMenu + 移动芯片同改；icons.tsx 本有 `user` 图标，净零）。
4. **harness rAF 饥饿坑（探针侧，非应用 bug）**：headless 后台标签 rAF 不触发 → React 19 Suspense 完成 `$RC("B:0","S:0")` 走 rAF 分支（`$RT` 未设）不执行 → DOM 双 header（fallback + hidden `S:0`）+ header 按钮无 fiber「假死」、点击无反应；真浏览器前台 rAF 正常 → 用户侧无感。修法：`Page.enable` → `Page.addScriptToEvaluateOnNewDocument`（rAF→setTimeout）→ reload；应急 `$RV($RB)` 手动补完成。注意 `addScriptToEvaluateOnNewDocument` 不先 `Page.enable` 会静默失效。
5. 弹窗居中 P2「存疑」证伪：overlay `fixed inset-0`（x=0 w=1440）+ 卡片 `max-w-md` x=496 w=448 → 几何精确居中；vision「右偏」为目测误差。

**U2e 发现（2026-12-09）**：

1. **Safari AutoFill（用户实测，PC+移动）**：登录态刷新出现「自动填入用户名」UI。根因 = Safari 启发式（id/name 敏感词 + password 邻接 + dialog 场景激进）撞上**关闭态弹窗输入框仍驻留 DOM**（opacity-0 不卸载设计）。对策组合（SSOT：`info/safari-autocomplete.md`）：CSS 隐藏 webkit 伪元素按钮（★★★★★）+ 关闭态 `readOnly={!open}`（开弹窗解除，输入不受影响）+ 保留语义 autoComplete；id 不改名（探针选择器依赖，CSS+readOnly 已覆盖触发面）。
2. 移动欢迎词：`hidden lg:block` → 全断点 `min-w-0 max-w-[18ch] truncate`；390 实测完整不截断、不触 logo/burger、无横溢。
3. **Safari 压扁回归（用户实测：Safari 不能输入/框压扁，Chrome 正常）**：根因 = `info/safari-autocomplete.md` 方法 1 的 `input::-webkit-textfield-decoration-container{display:none}`——该伪元素承载 WebKit 输入框内部编辑器容器，display:none 连内容区压扁；Chromium 不实现该伪元素故 harness 全绿不暴露。对策：删该规则、只留两条图标规则。验证 = playwright **webkit 真引擎**（npx 缓存 playwright-core 1.65.2 ↔ webkit-2388 精确配对，NODE_PATH 指向；缓存无 2359，python playwright 1.63 跑不动）：框高 38px、敲字入值、图标规则生效。
4. **关闭态 DOM 归零（用户实测：AutoFill 框仍自动跳出）**：readOnly 拦不住 Safari 解析（启发式只看 DOM）→ 两弹窗内容加 `rendered` 挂载门：开侧 0ms 挂载、关侧 240ms（遮罩淡出）后卸载；值在组件 state，重开不丢。实测 `[role=dialog] input`：关闭态 0 / 开 4 / 关后回 0 / 重开值保留。坑：①渲染期 setState（derived-state 官方写法）在该 React Compiler/PPR 组合下丢失（prevOpen 生效、rendered 丢）→ 改纯计时器驱动；②后台标签 setTimeout 节流 ≥1s → 探针采样关闭态要等 ≥1.2s 或直接读 fiber。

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
