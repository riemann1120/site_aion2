# 用户系统 — 规划与实施文档（SSOT）

> **定位**：用户系统（注册 / 登录 / 会话 / 账户）的单一事实来源，作用等同 `plan.md`（全站级）；本文件只辖用户系统子系统。全站进度与里程碑仍记 `plan.md`，两边互指（见 §十四）。
> **创建**：2026-12-08 · **状态**：**收口版（轮五追认）**——Q1–Q8 **全部拍板**（Q4/Q5 轮五追认）；依赖、数据模型、分阶段均已定案，**可启动 U0**。

---

## 一、目标与范围

### MVP（本工程）

1. **注册**：用户名（显示名）+ 邮箱/手机（其一）+ 密码；注册时验证码认证（**开发期 mock 固定码**，`OTP_PROVIDER` 开关，通道就绪即接邮件/短信）——**注册 OTP 即邮箱/手机验证（Q4）**；重名检查，注册成功自动登录；手机绑定 = 注册软提示 + 账户服务前硬门（Q6=B）；
2. **登录 / 退出**：凭据校验（邮箱/手机 + 密码）、**Redis 服务端会话**（不透明 sid cookie，7 天滑动）、退出清除；
3. **找回密码（Q4，轮五追认）**：`/recover` —— 邮箱/手机 + OTP（mock）→ 新密码；成功即**全端会话失效**；
4. **全局登录态**：Nav「登录 / 注册」占位按钮接真实路由；登录后显示用户菜单（复用现有 gold 按钮设计语言）；
5. **账户页 `/account`**（受保护，最小集，Q5 轮五追认）：身份摘要 + 修改密码区块 + 手机绑定区块（Q6=B）+ 退出；
6. **会话守卫**：`/account` 未登录重定向 `/login?next=`；已登录访问 `/login|/register` 回 `/account`。

### 长期挂钩（本期不做，数据模型与目录预留）

- 信誉体系（`status` / `role` 字段挂钩；计划书：失信判定、账号交易背书）；
- 账号绑定（游戏账号 ↔ 社区账号）、创作者体系、AI 陪伴个性化；
- 限流全量、注册后邮箱换绑（`email_verifications` sketch，P2）、头像/简介、第三方登录（`user_identities` 预留，Q8：本期只做技术预留不落地）。

### 与项目计划书对齐

- 运营节点：**2027.01「开放注册」**（计划书 §六.3 MVP 上线初期）→ 用户系统须先于上线就绪；
- 信誉体系服务于账号评估 / 交易 → **用户身份是全站长期基石**，数据模型从第一天留钩子（§四）。

---

## 二、现状与约束（承 plan.md §七）

| 项 | 现状 |
| --- | --- |
| 栈 | Next **16.5.0** App Router + `src/` + Turbopack；React 19.3；Tailwind v4（`@theme` 令牌）；TS strict；Node v24.18.0 |
| 构建形态 | `next.config.ts`：`cacheComponents: true` + `partialPrefetching: true`；`output:'export'` 已注释（常规 PPR 构建）→ **Server Actions / `cookies()` 可用** |
| 数据 | 无 DB、无 API 路由、无 Server Action；数据为 TS mock（`src/data`，Tier 1「类型即 schema」） |
| 基础设施 | 无 DB / 无缓存 / 无 Redis；本地 `docker-compose` 钉 **MySQL 8.x（utf8mb4）+ Redis 7**（U0）；生产实例随部署形态（R1） |
| Nav | `src/components/Nav.tsx`（client）：「注册 / 登录」为占位 `<button type="button">`（桌面 `md:block`、移动 `flex-1`）→ 本期接真 |
| 质量基线 | `npm run lint` / `tsc --noEmit` / `next build`；视觉验收 390/360/1440；dev console 基线（error+warn）；`docs/` 截图基线惯例 |
| 忽略规则 | `.gitignore` 已含 `.env*`、`/out/`；**注意 `.env*` 会连 `.env.example` 一起忽略**（需取反，见 D10） |
| Next 16 须知 | `middleware.ts` → **`proxy.ts`**（官方文档 `app/api-reference/file-conventions/proxy.md`）；认证指南 `app/guides/authentication.md`；**cache components 下的认证专章** `app/guides/authentication-with-cache-components.md`（官方示例 `with-iron-session-cache-components`） |

---

## 三、关键技术决策（D1–D10，轮四收口）

| # | 决策 | 结论 | 理由 / 备选 |
| --- | --- | --- | --- |
| D1 | 认证实现 | **自建轻量**：Server Actions + zod + Redis 会话（D2）+ argon2id（D5），不引认证库 | 官方两条路线中，库（Auth.js/Clerk…）重、与 cacheComponents 契合需额外适配；官方 auth guide + cache-components 专章的自建模式（form → action → session lib → DAL）可直接照抄结构，依赖最小、全程可控。OAuth 只做预留（Q8）→ 无需库的 multi-provider。备选：Auth.js（若日后落地 OAuth 再评估迁移） |
| D2 | 会话形态 | **Redis 服务端会话**（追认，轮四）：不透明 sid cookie `aion2_session`（`randomBytes(32)`）+ Redis `session:<sid>`（**7 天滑动 TTL**，Q3） | 可撤销（`DEL` 即时生效 → **消解 R5**）；多实例共享无进程亲和；富 payload（设备 / 踢线 / 登出所有设备）；OTP / 限流本就需要 TTL 存储，会话搭车边际成本近零。同机 GET ~0.5–1 ms。备选：JWT（jose HS256）→ **退场**（sid 随机、无签名密钥）；MySQL sessions 表 → R7 兜底（schema 预留） |
| D3 | 存储 | **MySQL（mysql2 promise 池）+ Drizzle ORM**（drizzle-kit `mysql` dialect 迁移） | **用户拍板（轮三）**。网络 DB → 多实例天然共享（R1 部分消解）；mysql2 纯 JS + node:crypto 哈希 → 全栈零原生（R2 消解、`serverExternalPackages` 退役）；utf8mb4（collation 见 R8）。用户系统采用三层解耦（`users` + `credentials` + `userCredentials` 三表）。备选：SQLite/Turso（零运维）→ 弃；裸 SQL → 弃 |
| D4 | 凭据 | **邮箱/手机（其一）+ 密码（≥8）**；用户名 = **显示名**（唯一、大小写不敏感、供检索，不作登录凭据） | 凭据解耦到 `credentials` 表（`identifier` 列存储邮箱/手机/OAuth ID），`users` 表通过 `userCredentials` 绑定关系关联。注册/登录通过 `credentials.identifier` 定位 → `users` 表取身份。**三层架构（轮五追认）**：`users` 纯身份、`credentials` 凭据池、`userCredentials` 绑定关系。落地三波：W1 = MVP（mock 通道）/ W2 = 短信通道就绪开手机注册与绑定 / W3 = OAuth（`credentials.kind='oauth'` 落地）。备选：用户名+密码（初版）→ 降为显示名 |
| D5 | 密码哈希 | **node:crypto argon2id**（m=19456 KiB、t=2、p=1、tagLength=32；Node ≥24.7 内置，零依赖） | **用户拍板（轮四）**。sha1 类快速哈希否决：实测单核 sha1 0.43 µs/op（2.35M/s）vs argon2id 17.2 ms/op；hashcat RTX 4090：SHA1 ~50 GH/s vs scrypt/bcrypt ~10⁴–10⁵ H/s（差距 10⁶×+；§十三轮三）。自描述编码串支持 rehash 升级；`secret`（pepper）可加（`ARGN2_PEPPER`）。备选：`@node-rs/argon2`（encoded 输出）/ bcryptjs（72 字符上限）→ 弃 |
| D6 | 校验 | **zod v4**：schema 单源（`lib/auth/definitions.ts`），Action 内服务端权威校验；表单复用 schema 做提示/错误映射 | 与 Tier 1「类型即 schema」惯例同构；zod 推导 TS 类型，tsc 即验证 |
| D7 | 路由结构 | `(auth)` 路由组：`/login`、`/register`（居中卡片布局）；`/account`（受保护） | 路由组共享 layout 不污染 URL；`/account` 独立顶层（后续扩展点：`/account/security`、`/account/links`） |
| D8 | 登录态分发 | **根 layout `UserProvider`（promise 不 await）+ Suspense + client 侧 `use()`** | 官方 cache-components 认证模式（专章 Step 3）：App Shell 保持静态，用户 UI 流式注入；Nav（client）经 context 消费，避免每页各自读 cookie |
| D9 | 守卫 | **`src/proxy.ts`**（Next 16 middleware 后继）做乐观守卫：**仅 sid cookie 存在性检查 + redirect，不读 Redis/DB**；每个 Server Action / DAL 内复验会话（Redis GET + `status='active'`） | 官方 pitfall：「别只靠 UI 做授权」——proxy 只是体验层优化，真校验贴近数据（`lib/auth/dal.ts`）。proxy 仅依赖 cookie → 运行时无关（R3） |
| D10 | 密钥与环境 | `DATABASE_URL` / `REDIS_URL` / `OTP_PROVIDER`（默认 mock）/ `ARGN2_PEPPER`（可选 pepper）；`.env.example` 模板入库（`.gitignore` 加 `!.env.example`） | `.env*` 通配会吞 `.env.example`，必须取反一行；密钥永不入库（`[REDACTED]` 惯例沿用）；**SESSION_SECRET 随 JWT 退场**（sid = randomBytes(32)，无签名密钥） |

**依赖清单（U0 安装，版本为 2026-12-08 npm latest）**：`drizzle-orm@0.45.4`、`mysql2@3.26.1`、`ioredis@6.1.1`、`drizzle-kit@0.31.x`（dev）、`zod@4.x`。**退场**：`better-sqlite3`（→MySQL）、`jose`（→Redis sid，无签名）、`bcryptjs`（→node:crypto argon2id 内置）、`@types/better-sqlite3`。**全栈零原生模块**（mysql2 / ioredis 纯 JS；argon2 内置）→ `serverExternalPackages` 退役（U0 以 build 验证）。

---

## 四、数据模型

### 三层架构

用户系统采用**三层解耦**设计：
- `users` — 纯身份层（显示名、状态、角色）
- `credentials` — 凭据池（邮箱/手机/OAuth 凭据值，与用户解耦）
- `userCredentials` — 绑定关系（用户 ↔ 凭据的多对多）

### `users` 表（纯身份层）

| 字段 | 类型（MySQL 8，utf8mb4） | 说明 |
| --- | --- | --- |
| `id` | INT UNSIGNED PK AUTO_INCREMENT | 内部主键 |
| `username` | VARCHAR(128) NOT NULL | 显示名（前端展示用，2–20 字符） |
| `usernameKey` | VARCHAR(128) NOT NULL | `LOWER(username)`，唯一索引，O(log N) 查重 |
| `passwordHash` | VARCHAR(255) | **argon2id 自描述编码串**（`argon2id$m=19456,t=2,p=1$…`）；纯 OAuth 用户为 NULL |
| `status` | VARCHAR(16) NOT NULL DEFAULT 'active' | `active \| banned` —— 信誉体系挂钩；DAL 每请求校验 |
| `role` | VARCHAR(16) NOT NULL DEFAULT 'user' | `user \| admin` —— 管理端挂钩 |
| `extra` | JSON | 扩展属性（头像、签名、语言偏好等），软扩展蓄水池 |
| `createdAt` | DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP | 注册时间（UTC） |
| `lastLoginAt` | DATETIME | 最后登录时间（UTC） |

索引：`uk_username_key`（`usernameKey` 唯一索引）、`idx_username`（`username` 索引）。

### `credentials` 表（凭据池）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | INT UNSIGNED PK AUTO_INCREMENT | 内部主键 |
| `identifier` | VARCHAR(255) NOT NULL UNIQUE | 凭据值（邮箱 / 手机 / OAuth provider_uid） |
| `kind` | VARCHAR(16) NOT NULL | `'password'`（邮箱/手机注册）或 `'oauth'`（第三方授权） |
| `provider` | VARCHAR(64) | 第三方平台名称（仅 `kind='oauth'` 时填写） |
| `verifiedAt` | DATETIME | 验证时间（邮箱验证、手机绑定流程写入） |
| `createdAt` | DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP | 创建时间（UTC） |

索引：`uk_identifier`（`identifier` 唯一索引），登录查找走此索引 O(log N)。

### `userCredentials` 表（绑定关系）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `userId` | INT UNSIGNED NOT NULL | FK → `users.id` |
| `credentialId` | INT UNSIGNED NOT NULL | FK → `credentials.id` |
| `createdAt` | DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP | 绑定创建时间（UTC） |

主键：`(userId, credentialId)` 防止重复绑定。解绑 = 删除此表中的一行，`credentials` 保留（防重注册）。

**Tier 1 惯例**：`lib/db/schema.ts` 同时导出 drizzle 表定义（mysql-core）与推导 TS 类型（`DbUser` / `SessionUser` / `DbCredential`），风格延续 `src/data/schema.ts`（类型即 schema，tsc 即校验）。

### Redis keys（D2 会话 + Q7 OTP + 限流）

| key | value | TTL | 说明 |
| --- | --- | --- | --- |
| `session:<sid>` | JSON `{ uid, un, iat, ua? }` | **7d 滑动**（读时续期） | 会话本体；可撤销 = `DEL`（R5 消解） |
| `user_sessions:<uid>` | SET\<sid\> | 随会话 | 踢线 / 登出所有设备（P2 账户管理） |
| `otp:<purpose>:<target>` | code（hash）+ 尝试计数 | 10 min | 注册 / 绑定 / 找回密码验证码；mock 通道 = 固定码 |
| `otp_limit:<target>` | INCR 计数 | 分桶（1min / 1h / 1d） | OTP 发送限频（真实通道参照：短信 1/分、5/时、10/天） |

### 已落实现有表（原"预留表"更新）

**`credentials` 和 `userCredentials` 已落地**，取代了原计划中的 `user_identities` 预留表（Q8：本期只做技术预留，不落地）。`credentials.kind='oauth'` 行直接对应 OAuth 绑定，`userCredentials` 表直接对应绑定关系。不再需要额外的 `user_identities` 表。

未落地：`email_verifications`（注册后邮箱换绑用，P2）、`user_profiles`（头像/简介，已移至 `users.extra` JSON）、`credit_records`（信誉，后续轮次）。~~`password_resets`~~ → Redis `otp:reset:<target>`（OTP 形找回密码，无 token 表）；~~`login_attempts`~~ → Redis 限流计数（§九）；~~`sessions` 表 / `users.token_version`~~ → Redis 会话（D2，R5 消解；MySQL sessions 表仅 R7 兜底，schema 预留）。

---

## 五、目录与模块规划

```
src/
  lib/
    db/
      index.ts            # mysql2 promise 池（DATABASE_URL）+ drizzle client（mysql-core）；globalThis 单例（HMR 稳）
      schema.ts           # users 表 + 推导类型（DbUser/SessionUser）
    redis/
      index.ts            # ioredis 单例（REDIS_URL）；globalThis（HMR 稳）
    auth/
      definitions.ts      # zod：signupSchema / loginSchema + 表单错误映射
      password.ts         # hashPassword / verifyPassword（node:crypto argon2id；server-only）
      otp.ts              # sendOtp / verifyOtp（Q7：OTP_PROVIDER = mock | smtp | sms；开发期 mock 固定码）
      session.ts          # createSession / getSessionUser / destroySession（Redis sid + cookies；server-only）
      dal.ts              # findUserByIdentifier / createUser / getUserById（'use server' 侧数据访问）
  app/
    (auth)/
      layout.tsx          # 居中卡片布局（设计语言 §六）
      login/page.tsx      # server component 壳 → <LoginForm/>
      register/page.tsx   # server component 壳 → <RegisterForm/>
      recover/page.tsx    # server component 壳 → <RecoverForm/>（找回密码，Q4）
    account/
      page.tsx            # 受保护最小档案 + 手机绑定区块（getSessionUser → 无则 redirect /login?next=/account）
    actions/
      auth.ts             # 'use server'：signup / login / logout / resetPassword（useActionState 契约）
    layout.tsx            # ＋ UserProvider（userPromise 不 await）包 children（D8）
  components/
    auth/
      AuthField.tsx       # 标签 + 输入 + 错误位（统一 focus ring / 金色系）
      LoginForm.tsx        # client：useActionState(login)
      RegisterForm.tsx     # client：useActionState(signup) + 验证码按钮（发送/倒计时/重发）
      RecoverForm.tsx      # client：useActionState(resetPassword)（发码/倒计时/新密码×2）
      UserMenu.tsx         # client：use(UserProvider) → 用户名按钮 + 下拉（账户 / 退出）
    Nav.tsx               # 占位按钮 → <Link>；右侧按登录态切 LoginButtons / UserMenu（Suspense fallback=登出态）
src/proxy.ts              # 乐观守卫（D9）：sid cookie 存在性 + redirect；matcher: /account、/login、/register
docker-compose.yml         # 本地开发：MySQL 8.x（utf8mb4）+ Redis 7；生产实例随部署形态（R1/R8）
drizzle.config.ts          # dialect mysql，schema/migrations 路径
.env.local / .env.example  # DATABASE_URL、REDIS_URL、OTP_PROVIDER（默认 mock）、ARGN2_PEPPER（可选）
```

### 关键接口签名（草拟，U1 定稿）

```ts
// lib/auth/session.ts（'server-only'）
createSession(user: DbUser, meta?): Promise<string>     // sid = randomBytes(32) → Redis SETEX session:<sid> 7d + cookie（§九 flags）
getSessionUser(): Promise<SessionUser | null>           // cookies() → sid → Redis GET（滑动续期）→ DAL 读行 → status 校验
destroySession(sid: string): Promise<void>              // Redis DEL + cookie 过期清除（+ user_sessions 摘除）
// Redis payload：{ uid, un, iat, ua? }（最小化；不含密钥与多余 PII）

// lib/auth/password.ts（D5 = node:crypto argon2id）
hashPassword(plain: string): Promise<string>            // NFKC normalize → argon2id(m=19456,t=2,p=1,tagLength=32) → 自描述编码串
verifyPassword(plain: string, hash: string): Promise<boolean>  // 解析参数 → 复算 → timingSafeEqual（支持参数升级 rehash）

// lib/auth/otp.ts（Q7：通道可插拔）
sendOtp(target: { email?: string; phone?: string }, purpose: "register" | "bind" | "reset"): Promise<void>
verifyOtp(target: { email?: string; phone?: string }, purpose: string, code: string): Promise<boolean>
// OTP_PROVIDER=mock → 固定码（仅开发期；prod 守卫防漏网）；smtp/sms = 真实通道（接口同形）

// lib/auth/dal.ts（'server-only'；mysql2）
findUserByIdentifier(identifier: string): Promise<DbUser | null>   // credentials.identifier JOIN → users
findUserByUsernameKey(usernameKey: string): Promise<DbUser | null>  // 注册查重（走 UNIQUE 索引）
createUser(input: { username; usernameKey; passwordHash?; identifier; kind: 'password'|'oauth'; provider? }): Promise<DbUser>  // 事务内：INSERT users → INSERT credentials → INSERT userCredentials
getUserById(id: number): Promise<DbUser | null>
bindCredential(userId: number, input: { identifier; kind; provider?; verified? }): Promise<DbCredential>  // 一人多绑
getUserCredentials(userId: number): Promise<DbCredential[]>  // 获取用户所有绑定凭据

// lib/auth/definitions.ts（zod v4）
signupSchema = { username: 2–20（中文/字母/数字/下划线）, email? | phone?（superRefine 其一必填）, code: 6 位, password: ≥8 }
loginSchema  = { identifier: email | phone, password: ≥8 }
resetSchema  = { identifier: email | phone, code: 6 位, password: ≥8, passwordConfirm: 同值 }

// app/actions/auth.ts（'use server'；(prevState, formData) => state，useActionState 契约）
signup(prev, formData)   // 校验 → 查重（usernameKey + credentials.identifier）→ verifyOtp → hashPassword → createUser（事务：INSERT users + INSERT credentials + INSERT userCredentials）→ createSession → redirect(next || /account)
login(prev, formData)    // 校验 → findUserByIdentifier（credentials.identifier JOIN → users）→ verifyPassword →（banned?）→ createSession → updateLastLogin → redirect(next || /account)
logout()                 // destroySession → redirect /
resetPassword(prev, formData) // 校验（resetSchema）→ findUserByIdentifier → verifyOtp("reset") → hashPassword 新密码 → update → 全端会话失效（user_sessions DEL）→ redirect /login
```

`?next=` 校验：仅接受以 `/` 开头且非 `//` 的同源路径（防开放重定向）。

---

## 六、页面与交互设计（沿用 P2 设计语言）

- **`/login` `/register`**：`(auth)` layout 居中卡片 —— `bg-surface` + `border-line` 发丝边 + `rounded-2xl`；标题区沿用 mono 编号风格（`01 / ACCOUNT` 式）；提交按钮复用 Nav「注册」gold 按钮样式（`bg-gold text-abyss`、hover `gold-soft` + 金色辉光）；输入框 `AuthField`（`focus-visible:ring-1 ring-gold/60`、错误态文字 `--color-ember`）；`useActionState` pending 态（按钮禁用 + 「提交中…」）；`Reveal`/`ScrollFade` 入场惯例（`motion-reduce` 降级）。注册卡片（Q6/Q7 形态）：用户名 + 邮箱/手机 + 验证码（发送/倒计时/重发；开发期 mock）+ 密码；登录卡片（D4 形态）：邮箱/手机 + 密码（＋「忘记密码」→ `/recover`）；找回密码卡片（Q4）：邮箱/手机 + 验证码（mock）→ 新密码 ×2；手机绑定区块置 `/account`（软提示 + 服务门，Q6=B）。
- **Nav 两态**：登出 = 「登录」outline 按钮 + 「注册」gold 按钮（→ `<Link>`）；登录 = `<UserMenu/>`（用户名按钮 → 下拉：账户 `/account`、退出 `form action={logout}`）。Suspense fallback = 登出态按钮（无布局偏移；登录用户短暂可见属可接受，U4 视 console/视觉定）。移动端下拉菜单同步两态。
- **`/account`（最小集，Q5 ✅ 轮五追认）**：卡片内用户名 / 邮箱 / 手机 / 状态 / 注册日期（`last_login_at` 可选）+ **修改密码区块**（旧密码 + 新密码，与找回密码同族）+ **手机绑定区块**（Q6=B：未绑 → 软提示；账户服务前硬门）+ 退出按钮；预留区块位（信誉，后续轮次填充）。
- **错误与重定向约定**：服务端错误中文文案；注册重名明示「用户名已被注册」，登录失败统一「邮箱/手机或密码错误」（防枚举，§九）；验证码错误明示「验证码不正确」；找回密码发码不暴露账户存在性、新密码两次不一致明示；成功 `redirect(next)`；表单错误回显不清空已输入值。

---

## 七、Cache Components 整合（Next 16 特有，照官方专章）

1. **会话读 = 请求时**：根 layout `const userPromise = getSessionUser()`（**不 await**；cookie → Redis GET → DAL 读行，同机 ~0.5–1 ms）传 `<UserProvider>`；client（Nav/UserMenu）`use(promise)` → Suspense 流式注入，**App Shell 保持静态**；
2. **`cookies()` 边界**：只在 server component / action / `use cache: private` 内调用；plain `use cache`（共享缓存）内调 `cookies()` 直接抛错；
3. **按用户数据**：`/account` 等用户派生数据走 `use cache: private`（browser-only）；缓存 key/tag **不得含密钥或用户敏感数据**（官方 pitfall，key/tag 明文存储）；
4. **instant navigation**：读会话的路由会被 instant-navigation validation 标记；U4 依 build 证据决定 —— 默认 App Shell + Suspense 即可，若提示再逐 segment `export const instant = true`（配 `cacheLife` stale ≥30s，专章 Step 6）；
5. **`partialPrefetching: true` 已开** → 登录态链接可逐链接 `<Link prefetch={true}>` 预取（成本：每链接一次服务端调用，U4 按需）；
6. **Server Actions 安全基线**：内置 origin 校验（CSRF）+ cookie `sameSite=lax`；**每个 action 内复验会话**（proxy 只乐观）；
7. **失效**：`updateTag`/`cacheTag` 预留（改密码 / 封禁场景）；会话侧撤销 = Redis `DEL`（即时）；找回密码成功 = 全端会话失效（`user_sessions` DEL）。

---

## 八、分阶段计划（U0–U5）

| 阶段 | 范围 | 交付 | 验收（门） |
| --- | --- | --- | --- |
| **U0 脚手架** | 决策已全部定案（§三/§十一）；装依赖（mysql2/ioredis/drizzle-orm/drizzle-kit/zod）；`docker-compose.yml`（MySQL 8.x utf8mb4 + Redis 7）；`drizzle.config.ts`（dialect mysql）；`.gitignore`（`!.env.example`）；`.env.example` | 可 `next build` 的空骨架 | lint / tsc / build 绿；build 输出无新警告 |
| **U1 数据层** | `lib/db/*`（schema + mysql client + 迁移）；`lib/redis/*`；`lib/auth/*`（password/session/otp/dal/definitions）+ server-only；OTP mock 通道 | 库模块齐 | tsc；node 冒烟脚本：hash→verify（argon2id 编码串）、createUser→findUserByIdentifier→getUserById 往返、Redis session set→get→del、OTP mock 发→验 |
| **U2 注册流** | `(auth)` layout；`RegisterForm`（含验证码按钮）；`actions/signup`（校验→查重→OTP→hash→建 user→session→redirect） | 注册全通 | 浏览器全流程（390+1440）：空提交/短密码/重名/非法字符/验证码错误路径 + 成功自动登录 |
| **U3 登录/退出/守卫** | `LoginForm`；`RecoverForm` + `/recover`（Q4）；`actions/login|logout|resetPassword`；`src/proxy.ts`（matcher 三路由、`?next=` 重定向、已登录回 `/account`） | 会话闭环 | 矩阵验证：正确/错误/banned 登录、退出、找回密码全流程（发码→新密码→旧会话失效）、`?next=` 合法与非法、直连 `/account` 深链 |
| **U4 全局登录态** | `UserProvider` + Suspense 接线；Nav 两态改造 + `UserMenu`；console 基线核查 | 站级登录态 | Nav 两态无偏移；首页 shell 仍静态（build 输出核查）；console error+warn 基线（现状对照） |
| **U5 `/account` + 打磨** | `/account` 最小页 + 修改密码区块（旧密码 + 新密码）+ 手机绑定区块（Q6=B，OTP mock）；视觉/a11y 收尾（focus ring、motion-reduce、aria）；全量回归 | MVP 收口 | lint/tsc/build；视觉 390/360/1440；`docs/` 截图基线（沿用惯例）；（可选）vitest 纯函数（password/session/zod/DAL） |

依赖链：U0 → U1 → {U2, U3} → U4 → U5；每阶段收口提交（用户惯例：指示后 `git add -A && git commit`，不 push）。
进度逐轮记 **§十三**；全站里程碑（开放注册 2027.01）记 plan.md。

---

## 九、安全清单

| 项 | 约定 |
| --- | --- |
| Cookie | `aion2_session` = **不透明 sid**（randomBytes(32)）：`httpOnly`、`sameSite=lax`、`secure`（生产）、`path=/`、`maxAge=7d`；滑动 = Redis TTL 读时续期 + cookie 重发 |
| 会话（Redis） | key `session:<sid>`，payload 最小化（`uid`/`un`/`iat`/`ua?`）；可撤销 = `DEL`（+ `user_sessions` 踢线）；**key/tag 不含密钥与 PII** |
| 密码 | ≥8（argon2 无硬上限，bcrypt 72 限制已解除）；**哈希前 NFKC normalize**（Node KDF 字符串输入 NFC/NFD 陷阱）；argon2id m=19456/t=2/p=1/tagLength=32；只存自描述编码串（支持 rehash 升级）；`ARGN2_PEPPER`（secret）可选；错误不回显 hash |
| 枚举防护 | 登录失败统一文案；注册重名明示（可接受 tradeoff）；OTP 验证失败统一「验证码不正确」；找回密码发码不暴露账户存在性 |
| 授权 | proxy 乐观（cookie 存在性）、**action/DAL 内复验**（Redis GET + `status='active'`）；`server-only` 锁 lib |
| CSRF | Server Action origin 校验 + `sameSite=lax` 双保险 |
| 重定向 | `?next=` 白名单校验（`/^\/(?!\/)/`），防开放重定向 |
| 限流 | Redis INCR + EXPIRE 分桶：MVP = 登录 / OTP 发送；全量 P2（真实通道限频参照：短信 1/分、5/时、10/天） |
| 密钥管理 | `DATABASE_URL` / `REDIS_URL` / `ARGN2_PEPPER` 仅 env；sid = random，无签名密钥（SESSION_SECRET 已随 JWT 退场）；`.env.local` 不入库；文档只记 `[REDACTED]` |
| 日后 | 邮箱验证、登录通知、泄露库比对（P2+） |

---

## 十、质量门与验证

- **静态门**（每阶段）：`npm run lint`、`tsc --noEmit`、`next build`（关注：新路由动态标记、instant validation 提示、console 基线）；
- **浏览器流**（U2–U5）：注册 → 自动登录 → Nav 态切换 → `/account` → 退出 → 守卫重定向；视口 390/1440（360 溢出照旧核查）；dev console error+warn 对照现状基线；
- **数据冒烟**（U1）：MySQL 直查 `users` 行 / hash 编码串前缀（`argon2id$`）/ Redis `session:*` key 与 TTL；
- **单测（可选，U5）**：vitest node 环境覆盖纯函数（password / session / zod / DAL）——与 plan.md §六「单测提案（Vitest）」互为落地首案。

---

## 十一、风险与未决问题

### 风险

| # | 风险 | 缓解 |
| --- | --- | --- |
| R1 | **部署形态未定**（plan.md §七.4）；MySQL / Redis 实例来源（云 vs 自驻）未定 | DAL / `lib/redis` 隔离留换实例余地；**实例来源 U5 前定案** |
| R2 | ~~better-sqlite3 原生模块 × Turbopack 构建~~ | **已消解**：mysql2 / ioredis 纯 JS + node:crypto argon2 内置 → 全栈零原生；U0 build 验证 |
| R3 | `proxy.ts` 为 Next 16 新约定，运行时/限制待证 | 设计仅依赖 cookie（sid）存在性（运行时无关、不读 Redis）；U3 实证；不行则守卫下沉到各 page（`getSessionUser` → redirect） |
| R4 | cacheComponents × 会话读（全站 layout 级） | 官方专章模式成熟（`with-iron-session-cache-components` 示例同构）；U4 以 build 证据为准，备 `instant` segment 配置 |
| R5 | ~~JWT 无状态 → 撤销弱~~ | **已随 D2 Redis 消解**（`DEL` 即时撤销；`user_sessions` 踢线）；`status` 每请求校验仍保留（双保险） |
| R6 | W2/W3 外部依赖（短信资质/报备、微信网站应用）——**Q8：移出项目、运营侧自理** | 代码侧只预留：`OTP_PROVIDER` 开关、`user_identities` sketch；通道未就绪 → mock/灰度，不阻塞开放注册 |
| R7 | Redis 运维（D2 已采）：持久化配置、故障 = 全员重登录 | 同 VPS 自驻 + AOF/RDB + restart policy；故障模式 = 重登录（可接受）；兜底 = MySQL sessions 表（零新增依赖，schema 预留） |
| R8 | MySQL 版本/collation 漂移（`utf8mb4_0900_ai_ci` 仅 8.x；5.7 为 `utf8mb4_unicode_ci`） | 本地 `docker-compose` 钉 8.x；collation 记入迁移；生产实例随部署形态（R1） |

### 未决问题（Q1–Q8：全部 ✅ 拍板）

| # | 问题 | 结论 |
| --- | --- | --- |
| Q1 | 凭据组合 | ✅ **追认（轮四）**：邮箱/手机（其一）+ 密码；用户名 → 显示名（仍唯一、供检索）；D2 = Redis 会话 |
| Q2 | 哈希 | ✅ **node:crypto argon2id**（轮四）：m=19456/t=2/p=1；sha1 否决（实测 + hashcat 基准，§十三轮三） |
| Q3 | 会话时长 | ✅ **7 天滑动**（轮四）；「记住我」P2 |
| Q4 | MVP 含邮箱验证 / 找回密码？ | ✅ **（轮五追认）**：MVP 含——邮箱验证 = 注册 OTP 即验证（mock 同形）；找回密码 = `/recover`（邮箱/手机 + OTP → 新密码，成功全端失效；Redis `otp:reset:*`，无 token 表）；注册后邮箱换绑 P2 |
| Q5 | `/account` 最小集 vs 富集？ | ✅ **最小集（轮五追认）**：身份摘要 + 修改密码区块 + 手机绑定区块 + 退出；富集挂钩创作者体系 |
| Q6 | 手机绑定强制时机 | ✅ **B（轮三）**：注册软提示 + 账户服务前硬门；`phone`/`phone_verified_at` 第一天入 schema |
| Q7 | MVP 注册验证通道 | ✅ **（轮三）**：开发期邮件/短信验证码均 **mock 固定码**（`OTP_PROVIDER=mock`），真实通道就绪即接——接口同形，不阻塞主线 |
| Q8 | 主体资质 / 第三方登录 | ✅ **（轮三）**：资质非技术问题、移出项目（运营侧自理）；第三方登录 = **只做技术预留**（`user_identities` sketch），本期不落地 |

> **三波落地**（第二轮评估，已并入正文）：W1 = MVP（mock 通道，2027.01 开放注册）/ W2 = 短信通道就绪 → 手机注册与绑定（R6：资质/报备为外部前置）/ W3 = OAuth（`user_identities` 预留，Q8 不落地）。

---

## 十二、决策记录

| 日期 | 决策 | 状态 |
| --- | --- | --- |
| 2026-12-08 | D1–D10 立项（自建轻量 / `(auth)` 组 / UserProvider+Suspense / proxy 乐观守卫 / env 惯例 / zod v4） | ✅ |
| 2026-12-08 | D2 修订：JWT（jose）→ **Redis 服务端会话**（sid cookie、7d 滑动、可撤销；jose 退场） | ✅ 追认（轮四） |
| 2026-12-08 | D3 修订：SQLite（better-sqlite3）→ **MySQL**（mysql2 + Drizzle `mysql`；utf8mb4；docker-compose 钉 8.x） | ✅ 用户拍板（轮三） |
| 2026-12-08 | D4 修订：用户名+密码 → **邮箱/手机+密码**（用户名 → 显示名；注册验证码） | ✅ 追认（轮四） |
| 2026-12-08 | D5：bcryptjs → **node:crypto argon2id**（sha1 否决；实测 + hashcat 基准，§十三轮三） | ✅ 用户拍板（轮四） |
| 2026-12-08 | Q3 = 7 天滑动 +「记住我」P2 | ✅（轮四） |
| 2026-12-08 | Q4 = 不含（email 预留、P2 补）/ Q5 = 最小集 | ◐ 待追认（轮四超时记默认值） |
| 2026-12-08 | **Q4/Q5 追认（轮五）**：Q4 = MVP 含邮箱验证（注册 OTP）+ 找回密码（`/recover`、`otp:reset:*`、全端失效）；Q5 = `/account` 最小集（+ 修改密码区块） | ✅（轮五） |
| 2026-12-08 | Q6=B / Q7=mock 可插拔 / Q8=资质移出 + OAuth 技术预留 | ✅ 用户拍板（轮三） |
| 2026-12-08 | **user_system.md 收口重写（轮四）**：第二轮修订并入主干、Redis keys 设计新增、U0–U5 与安全清单更新、依赖精简（jose/bcryptjs/better-sqlite3 退场，ioredis 进） | ✅ |

---

## 十三、进度记录（逐轮追加）

| 轮次 | 日期 | 内容 | 结果 |
| --- | --- | --- | --- |
| 一 | 2026-12-08 | 文档建立：范围（MVP 五项 + 长期挂钩）、现状约束盘点（承 plan.md §七）、D1–D10 决策、数据模型、目录与接口草拟、页面设计、cache components 整合七条、U0–U5 分阶段（各带验收门）、安全清单、质量门、R1–R5 风险、Q1–Q5 未决 | ✅ 规划成形，未动代码 |
| 二 | 2026-12-08 | 用户提三点升级（①邮箱/手机+密码+注册验证码、OAuth 一键 ②邮箱用户须绑手机 ③Redis 统一会话）；评估：三条均成立——约束外化为资质门槛链（短信 10–15 工作日、个人认证不可报备、游戏签名需版号/网文证；微信网站应用需非个人主体+ICP 备案域名）与 Redis 运维成本；建议三波落地 + D2/D4 修订 + R6/R7 + Q6–Q8 | ✅ 评估记录在案，待拍板（正式修订未落笔） |
| 三 | 2026-12-08 | 用户拍板 Q6=B / Q7=开发 mock 通道可插拔 / Q8=资质移出项目+第三方技术预留；**MySQL 数据层拍板**（D3 修订；R1/R2 联动、新增 R8）；哈希讨论实测（Node v24.18.0 单核）：sha1 0.43 µs/op（2.35M/s）vs **argon2id m=19456/t=2/p=1 → 17.2 ms/op**（m=65536/t=3 → 99.1 ms）、scrypt N=2^14 → 18.8 ms（N=2^17 → 276.8 ms；陷阱：默认 maxmem 32 MiB，须显式传，否则 "memory limit exceeded"）、pbkdf2-sha256-600k → 72 ms；hashcat RTX 4090 公开基准：SHA1 ~50 GH/s vs scrypt(mode 8900) ~7–25 kH/s、bcrypt ~200 kH/s → 差距 ~10⁶–10⁷×；**crypto.argon2/argon2Sync 内置（v24.7.0+；`{message,nonce,memory,passes,parallelism,tagLength,secret?}`，sync+async 实测通）** → Q2 推荐更新 | ✅ Q6–Q8+MySQL 记录在案；Q2 待拍板 |
| 四 | 2026-12-08 | 用户拍板 **Q2 = node:crypto argon2id**；**Q1/D2 追认**（邮箱/手机凭据 + Redis 会话）；**Q3 = 7 天滑动 +「记住我」P2**；Q4/Q5 超时记默认值（不含·email 预留 / 最小集，待追认）；**收口重写**：D2/D4/D5 修订并入主干、Redis keys 设计新增、U0–U5 与安全清单更新、依赖精简（jose/bcryptjs/better-sqlite3 退场、ioredis@6.1.1 进、全栈零原生） | ✅ 决策齐备，待启动 U0 |
| 五 | 2026-12-08 | **Q4/Q5 追认**：Q4 = MVP 含邮箱验证（注册 OTP 即验证）+ 找回密码（`/recover`：邮箱/手机 + OTP → 新密码，成功全端会话失效；Redis `otp:reset:*`，`password_resets` token 表划归 Redis）；Q5 = `/account` 最小集（+ 修改密码区块）；**用户系统三层架构定案（`users` + `credentials` + `userCredentials`）；D3/D4 修订、D5 更新为 node:crypto argon2id 内置 → PHC 编码串；U0–U5 与安全清单同步更新** | ✅ Q1–Q8 全拍板，三层架构已落地（schema + migration + DAL），待启动 U2 |

---

## 十四、与 plan.md 的关系

- `plan.md` = **全站级** SSOT（骨架、设计系统、内容管道、质量基线、阶段交接）；本文件 = **用户系统** SSOT；
- 互指：plan.md §五待办与 §七.4 指向本文；本文 §二承 plan.md §七现状；
- 分工：全站里程碑 / 运营节点（开放注册 2027.01 等）记 plan.md；用户系统实施细节、决策、轮次进度记本文；
- 惯例沿用：类型即 schema、质量门、视觉验收、`docs/` 截图基线、提交不 push、文档只记 `[REDACTED]`。
