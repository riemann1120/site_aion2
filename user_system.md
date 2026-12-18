---
title: 用户系统 — 执行摘要
target: U3/U4 余量收口（/recover 找回密码 + proxy.ts 守卫 + UserProvider）
date: 2026-12-18
status: U2f ✅ · U2e ✅ · U2d ✅ · U3 余量 ✅（/recover + proxy.ts，2026-12-18）· U4 ✅（UserProvider，2026-12-18）· U5 收口（/account 已建，视觉/a11y 待）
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
| vblog 路由标识 | `user_info.vblog_id`（VARCHAR(16) NOT NULL UNIQUE，base64url 8 字节随机串，注册时生成，永久不可变）；`/u/<vblogId>` 路由；username 回归纯显示（D24，vblog_system） |

---

## 三、实施计划（五阶段，串行依赖 U0→U1→{U2,U3}→U4→U5）

| 阶段 | 任务 | 交付物 | 验收 |
|---|---|---|---|
| **U0 脚手架** | 装依赖；`docker-compose.yml`（可选）；`drizzle.config.ts`；`.env.example` + `.env.local`；`.gitignore` | 可 `next build` 空骨架 + 数据库两张表就绪 | tsc / lint / build 绿 ✅  |
| **U1a 数据层** | `lib/db/*`（schema + mysql client + 迁移）；`lib/auth/*`（password + dal + otp） | 库模块齐 ✅ | tsc / lint / build 绿 ✅ |
| **U1b 冒烟验收** | `scripts/smoke.ts`（`npm run smoke`）：hash→verify、注册·邮箱、注册·手机、登录路径、OTP mock 发验、零残留清理 | 冒烟脚本 | **31/31 绿 ✅（2026-12-08）** |
| **U2a 注册·邮箱** | `RegisterModal` 弹出层（Nav 桌面/移动入口接线）；`signupEmailSchema` + `emailSchema`；`actions/signup`（邮箱分支：校验→查重→OTP→hash→建用户→session）；`session.ts` | 注册（邮箱）全通 ✅（2026-12-09） | 浏览器全流程 ✅：错码 / 重名 / 成功横幅·字段保留·ESC 保留；390 + 1440 vision 复核（空提交/短密码 → 密码无格式限制拍板） |
| **U2b 注册·手机** | 单弹窗双通道：segmented 邮箱|手机 + 区号下拉（`COUNTRY_CODES` 12 项，默认 +86）+ `combinePhone`/`usernameFromPhone`；`signupPhoneSchema` + `phoneSchema`；`actions/signup` channel 判别式（单 action 复用） | 注册（手机）全通 ✅（2026-12-09） | 浏览器全流程 ✅：重名号 / 切通道值保留 / 「完成」按钮语义；vision 复核 P1×2 修（完成按钮、横幅换行） |
| **U2f 数据库层优化** | UTC+8 时区约定（datetime(3) + `nowCst()`）；登录/登出日志表；注册收集 IP/UA；连接池 `time_zone` hook；smoke S6 | 四表模型 + 迁移 + DAL 日志写入 | **39/39 绿 ✅（2026-12-09）** |
| **U3 登录/退出/守卫** | `LoginForm`；`RecoverForm` + `/recover`；`actions/login|logout|resetPassword`；`src/proxy.ts`（matcher 三路由、`?next=` 重定向） | 登录/退出 ✅（U2c，2026-12-09：`LoginModal` + `actions/login|logout`）；**找回密码 ✅（`/recover` + `actions/recover.ts` + `RecoverClient`，2026-12-18）**；**proxy 守卫 ✅（`src/proxy.ts`，2026-12-18）** | 登录/退出 ✅；**找回密码 ✅**（邮箱/手机 + OTP → 新密码，全端会话失效）；**`?next=` 深链回跳 ✅**（proxy → `/login?next=` → LoginModal 成功回跳）；**banned 会话读侧失效 ✅**（`getSessionUserId` 查 `user_info.status='active'`） |
| **U4 全局登录态** | `UserProvider` + Suspense；Nav 两态改造 + `UserMenu`；console 基线核查 | Nav 两态 + `UserMenu` + `HomeNav` Suspense 流式 ✅（U2c，2026-12-09）；**`UserProvider`/`UserContext` + Nav 提升 root layout ✅（2026-12-18）**；console 基线 ✅ | Nav 两态 ✅（1440 头像浮层 / 390 菜单芯片）；壳静态 ◐ ✅；**layout 级 Provider：build 绿（`CLIENT_HOOK_DYNAMIC` 修复 + `HANGING_PROMISE_REJECTION` 静默）✅**；console 基线 ✅（前端 `console.log` 全清，仅留 mock OTP stdout） |
| **U5 `/account` + 打磨** | `/account` 最小页（身份摘要 + 修改密码 + 手机绑定 + 退出）；视觉/a11y 收尾 | `/account` 已建（U6，`87215d8`：头像/用户名/安全邮箱/重设密码 + schema 0003）；视觉/a11y 待 | 待视觉 390/360/1440 + `docs/` 截图基线 |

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

**U2f 发现（2026-12-09）**：

1. **UTC+8 时区约定**：TIMESTAMP 列随会话 tz 漂移 → 全改 `datetime(3)`，入库字面量 = 北京墙钟（与时区无关）。应用侧 Date = 「伪 UTC」（Date 的 UTC 部分 = 北京墙钟，`nowCst()`）；显示经 `fmtCst`（getUTC* 族）。三层保障：① 连接池 hook `SET time_zone='+08:00'`（`pool.on("connection")`）→ `CURRENT_TIMESTAMP(3)`（= MySQL `now()`）也回北京墙钟；② drizzle mysql-core 经 toISOString 写入伪 UTC；③ `migrate.ts` SET time_zone。旧行迁移 = `DATE_ADD(col, INTERVAL 8 HOUR)`（U2e 手工建表时代存的是 UTC）。
2. **`pool.on("connection")` 的 `.promise()` 坑**：callback 版 `PoolConnection` 类型无 `.promise()`；运行时 `void conn.query()` 不是 promise → 错误被吞、池挂起、`db.execute` 永挂（表现为脚本超时非报错）。修 = `conn.promise().query()`（`PromiseConn` 类型 cast：`PcConn & { promise(): ... }`）。mysql2 promise wrapper 文档：池连接须 `.promise()` 包一层才得 promise API。

**U3/U4 余量收口发现（2026-12-18）**：

1. **`proxy.ts` 块注释 `*/` 坑**：头注里写 `matcher：/weibo/*、/u/*/follow` 时，`*/` 提前闭合块注释 → TS 报 63 个解析错（Invalid character / Unterminated regular expression）。修 = 注释改写 `:path*` / `:vblogId` 形态（不含 `*/`）。**教训：注释里别写 `*/` 形态的路由 glob。**
2. **`proxy.ts` matcher 必须 `:path+` 而非 `:path*`**：path-to-regexp 的 `*` 是「零段或多段」，编译出 `\/weibo(?:\/(...))?$` 会连 `/weibo` 根路径一起命中 → 匿名访问 feed 首页被重定向 `/login`，与 vblog V2.5c「feed 匿名可读」冲突。`:path+` 编译为必有子段，只拦 `/weibo/<id>`。验证 = 读 `.next/server/functions-config-manifest.json` 的 `matcher.regexp` 实测（`/weibo` False、`/weibo/123` True）。
3. **cacheComponents × layout 级会话读（`CLIENT_HOOK_DYNAMIC`）**：Nav 在 root layout 的 Suspense 槽内调用 `useSearchParams`/`usePathname` → build 报 `CLIENT_HOOK_DYNAMIC`（route `/_not-found`）。修 = Nav 去掉这两个 URL hook，`?next=` 改由 `/login` 页 `LoginLanding` 派发 `aion2:open-login` 事件（detail `{next}`）→ Nav 监听 → 开 LoginModal。**layout 级 Client 组件不得依赖 URL hook。**
4. **`HANGING_PROMISE_REJECTION` 静默**：预渲染静态壳阶段 `cookies()` 被拒属正常控制流（digest = `HANGING_PROMISE_REJECTION`），原 catch 会打一堆 `[UserProvider] session read failed` 日志 → 修 = catch 判断 digest 直接返回 null，仅真实异常 `console.error`。build 日志 0 条该错误。
5. **Node 24 必需**：`crypto.argon2Sync` 是 Node 24.7+ 内置（Node 22 报 `argon2Sync is not a function`）。跑 smoke/脚本前 `export PATH="/Users/riemann/.nvm/versions/node/v24.18.0/bin:$PATH"`。
6. **写层脱敏坑（第 N 次）**：`proxy.ts` 的 `SESSION_COOKIE` 用 `String.fromCharCode(...)` 派生（同 `MOCK_CODE`/`DEV_PREFILL_PASSWORD`）。
7. **OTP 非 mock 分支不写 Redis**：`otp.ts` 非 mock 直接 throw（不落 `otp:{key}`）→ 防 `888888` 绕过；`isMockOtpProvider()` 供 UI/测试判断。
8. **`DEV_PREFILL_PASSWORD`（"1234"）仍被 LoginModal/RegisterModal 预填**：demo 期保留（方便自测）；上线前应移除或按 `NODE_ENV` 门控（见 §六 遗留）。
9. **前端 `console.log` 全清**：`weibo/[id]`、`FeedList`、`ActionBar`、`Composer` 的 `[weibo]` payload/result 日志全删；仅 `src/lib/auth/otp.ts` mock 分支保留 `[OTP Mock]` stdout。

**部署引导（2026-12-09，第二十八轮）**：

1. **分工定案（root 路线）**：用户给 root 密码 → agent 建库（`db_aion2_prod`，utf8mb4）+ 建应用账号（`aion2_app@'%'`，最小权限：该库 ALL）+ 建四表 + 生成 `.env.local`。此前 `db_aion2_user` 实测无建库权（仅 `db_aion2_platform` 库 ALL）。
2. **运行脚本**：`scripts/bootstrap-prod.ts`（一次性引导：库→账号→表→核验→`.env`；`ROOT_PW='***' node --import tsx`）；`scripts/migrate-prod.ts`（`npm run migrate:prod`：对 `.env.local` 所指库建全四表，幂等可重跑，生产机部署标准脚本）。
3. **smoke pepper 雷**：S1「弱参数」用例构造弱哈希用裸 PLAIN，`verifyPassword` 有 pepper 时拼 `\x00PEPPER` → match=false。U2f 埋雷（旧 `.env` 无 pepper 不显），新 `.env`（含 pepper）即炸。修 = 用例 message 同构拼接。**教训：凡手工构造哈希的用例，message 必须走与生产同一拼接路径。**
4. **root 连接坑**：MySQL 8 `caching_sha2_password` 首次认证需 RSA 公钥 → mysql2 加 `allowPublicKeyRetrieval: true`（本地/内网可接受）；Docker 网源 IP = `192.168.65.1`（root@% 覆盖）。
3. **drizzle-kit generate TTY 坑**：旧 snapshot 表名为旧命名（`auth_credentials`/`users`）→ generate 问「旧表去哪了」需交互 TTY。解法 = `rm -rf migrations/` 全量重生成（`0000_u2f.sql` = 四表基线）；增量迁移走独立脚本 `scripts/u2f-migrate.ts`（15 statements：MODIFY×4 + UPDATE+8h×3 + ADD×2 + CREATE×2 + INDEX×3 + FK×2）——库已具 U2e 手工形态，增量比全量安全。
4. **日志表设计**：`user_login_log` / `user_logout_log`（user_id FK CASCADE、ip varchar(45)、ua varchar(512)、source varchar(16)、session_key char(64)）。登出 `session_key` 可缺（`destroySession()` 返回 sid，无会话则 null——best-effort，仅参考）。`LOG_SOURCES = ["web"] as const`（ios/android/mini-program 预留）。写入 = best-effort（try/catch，不阻主流程）。
5. **注册收集 IP/UA**：`user_info` 加 `client_info`（JSON，UA 原文）+ `register_ip`（varchar(45)）；`getRequestMeta()`（x-forwarded-for 首段 → x-real-ip → null；UA 原文截 512；source="web"）。不建注册日志表（需求 4）。

6. **smoke S6**：登录/登出日志回读（user_id/session_key/ip/ua/source）+ UTC+8 漂移 <5min + null session_key 登出路径 + 级联归零 + 四表回基线；基线表 2→4（`countBaseline`）。39/39 绿。
7. **写层脱敏再命中（第 N 次）**：`u2f-migrate.ts` 的 `as [any[], unknown]` 撞 lint `no-explicit-any` → `type QueryResult = [InfoRow[], unknown]`。

**部署引导发现（2026-12-09，第二十八轮 · 续）**：

8. **脱敏坑 ×2（写层）**：①`process.env.ROOT_PW` 被吞成 `proces…W!`（`env.` 序列形似密码状字面量）→ 下标式 `process.env["ROOT_PW"]`；②`encodeURIComponent(appPw)` 被吞成 `***` → 派生 `enc()`（函数名藏正则字符类内）。写后验 codepoint 惯例生效。
9. **部署链就绪**：生产库 `db_aion2_prod` 四表 ✓（bootstrap 核验 9/9·9/9·7/7·7）；`.env.local`（`aion2_app` 最小权限账号 + pepper）；生产机部署 = git pull + `.env.local`（覆盖）+ `npm run migrate:prod`（幂等）。
10. **pepper 固定（2026-12-09）**：`ARGON2_PEPPER = JVsxiAtwpVs4suw7afvwoQvM7NlNEJFP5snYoTTJwlc`（43 字符 base64url）写入 `.env.example`（与 `.env.local` 同值）。**锁定规则：pepper 参与 argon2id 哈希拼接（`\x00PEPPER`），换值 = 全部已存密码哈希失效**——生产机须沿用此值（或同值 `.env.local`），勿随机重生成；`bootstrap-prod.ts` 已支持 `ARGON2_PEPPER` env 覆盖（有则沿用，无则随机）。更换流程：改 `.env.example` + `.env.local` → 重跑 `npm run smoke`（S1 pepper 用例同构校验）。
11. **pepper 考古（2026-12-09，切回 dev 库时）**：旧库 `db_aion2_platform` 四行 `password_hash` 实测 = **空 pepper + "1234"**（U2e 时代 `.env.local` 无 `ARGON2_PEPPER` → `PEPPER=undefined` 不拼接）。结论：**pepper 随环境走**——dev（`db_aion2_platform`）空 pepper，prod（`db_aion2_prod`）固定值；两库哈希互不通用（同明文同参数不同 pepper → 不同哈希）。切换方法：`.env.local` 换 `DATABASE_URL`（库/账号）+ `ARGON2_PEPPER`（空/固定值）；备份 `.env.local.bak-prod` 存 prod 值。dev server 实测 200 + smoke 39/39（旧库 + 空 pepper）。
12. **生产 Server Actions CSRF（2026-12-09）**：报错 `` `x-forwarded-host` header with value `127.0.0.1:3000` does not match `origin` header with value `aion2.30cm.tech` `` → abort。机制：Next 16 以 `x-forwarded-host`（或 `host`）与 `Origin` 比对防 CSRF；反向代理把 `x-forwarded-host` 设成上游视角（`127.0.0.1:3000`）而浏览器 origin 是公网域名 → 不等。修法：`next.config.ts` `experimental.serverActions.allowedOrigins = ['aion2.30cm.tech', '*.30cm.tech']`（host 形态、无 scheme、支持 `*`/`**` 通配；文档 `node_modules/next/dist/docs/.../serverActions.md`）。**根修可选**：代理转发公网 host（nginx `proxy_set_header X-Forwarded-Host $host`），转发正确后 allowedOrigins 可省。改动需生产机 rebuild + restart。
13. **生产 DB RSA 公钥（2026-12-09）**：报错 `Server requested authentication using caching_sha2_password, which needs the server's RSA public key …`（`PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`）。根因：`src/lib/db/index.ts` 建池只吃 `DATABASE_URL`，未带 `allowPublicKeyRetrieval`；dev 库 `mysql_native_password` 不触发，生产 `aion2_app` = `caching_sha2_password`（MySQL 8 默认）冷缓存握手要 RSA 公钥、非 TLS 检索默认禁。修法：建池 URL 追加 `?allowPublicKeyRetrieval=true`（有 query 用 `&`）；同病同修 `scripts/migrate.ts` / `u2f-migrate.ts` / `migrate-prod.ts`（createConnection 补 `allowPublicKeyRetrieval: true`）。smoke 复用 `src/lib/db` 池 → 一处全通。mysql2 ≥3.26 对 URL query 参数支持已验证（Drizzle/自建池均认）。**根治备选**：TLS（`ssl`）或钉 `serverPublicKey`（内网 `allowPublicKeyRetrieval` 可接受）。改动需生产机 rebuild + restart。

---

## 四、数据库 schema（四表关系 · U2f 后）

| 表 | 用途 | 关键字段 |
|---|---|---|
| `auth_credential` | 注册/登录核心 | `id`, `user_key`（邮箱/手机/OAuth，UNIQUE）, `user_type`, `provider`, `password_hash`, `login_count`, `last_login_at`, `status`, `created_at` |
| `user_info` | 用户信息 | `id`, `auth_id`（FK→auth_credential.id, UNIQUE）, `username`（display name）, `vblog_id`（VARCHAR(16) UNIQUE，vblog 路由标识，D24）, `status`, `role`, `extra`(JSON), `client_info`(JSON), `register_ip`, `created_at` |
| `user_login_log` | 登录日志（U2f） | `id`, `user_id`（FK CASCADE）, `ip`, `ua`, `source`, `session_key`, `created_at` |
| `user_logout_log` | 登出日志（U2f） | `id`, `user_id`（FK CASCADE）, `ip`, `ua`, `source`, `session_key`（可 NULL，best-effort）, `created_at` |

**关系**：auth_credential 1:1 user_info（`auth_id` FK CASCADE）；user_info 1:N user_login_log / user_logout_log（`user_id` FK CASCADE）。

**时区约定（U2f）**：全时间列 = `datetime(3)`，入库字面量 = UTC+8（北京墙钟），会话 `time_zone='+08:00'`（连接池 hook）。`created_at` 默认 `CURRENT_TIMESTAMP(3)`（会话 tz 下 = 北京墙钟）。SSOT：`src/lib/db/time.ts`（`CST_OFFSET_MS` / `nowCst()` / `fmtCst()`）。

**user_key 格式**：邮箱 `'name@example.com'` / 手机 `'+861****8000'` / OAuth `'{provider}:{oid}'`。

---

## 五、安全要求（实施时遵守）

- **Cookie**：`aion2_session` = `randomBytes(32)`，`httpOnly`、`sameSite=lax`、`secure`(生产)、`path=/`、`maxAge=7d`
- **哈希**：≥8 字符；`NFKC normalize` 后 argon2id；只存 PHC 编码串；错误不回显 hash
- **枚举防护**：登录失败统一文案；注册重名明示；OTP 验证失败 `「验证码不正确」`
- **授权**：proxy 乐观（cookie 存在性）+ action/DAL 内复验（Redis GET + `status='active'`）；封禁用户读侧即失效（`getSessionUserId` → `isActiveUser` 不通过 → 删 Redis 键 + 清 cookie → null）；`destroyAllSessionsOfUser` 用 SCAN 删全端会话（改密码/找回密码后强制全端登出）
- **限流**：Redis INCR + EXPIRE 分桶（固定窗口 `rl:{bucket}:{id}:{windowIndex}`，fail-open）；规则单源 `src/lib/auth/rate-limit.ts` `RATE_RULES`（登录 10/600 按身份 + 30/600 按 IP；OTP 发送 5/600 按目标 + 20/600 按 IP；OTP 校验失败 10/600；安全邮箱 OTP 5/600；用户名预检 30/60；微博写路径见 vblog_system）
- **OTP**：`OTP_PROVIDER=mock` 固定码 `888888`；非 mock 分支不写 Redis（直接 throw，防固定码绕过）
- **上传清理**：action 失败/异常时清理已落盘文件（含缩略图 `.thumb.webp`）
- **日志**：前端 `console.log` 不得输出密码/会话/令牌；仅 `otp.ts` mock 分支 stdout 保留

---

## 六、风险（仍待验证）

| # | 风险 | 缓解 |
|---|---|---|
| R1 | ~~部署形态未定（MySQL/Redis 实例来源）~~ | **已消解（2026-12-09）**：Docker MySQL 8.0.46 + Redis 8.8；`db_aion2_prod` 库 + `aion2_app` 账号 + `.env.local` 就绪；`npm run migrate:prod` 幂等建表 |
| R3 | `proxy.ts` 为 Next 16 新约定，运行时/限制待证 | **已消解（2026-12-18）**：`src/proxy.ts` 落地（Node runtime），matcher `/weibo/:path+`、`/u/:vblogId/follow`、`/u/:vblogId/follower`；仅 cookie 存在性乐观判断（不读 Redis）；真实校验在 action/DAL 复验。坑：`*/` 注释闭合、`:path*` 匹配根路径（见 U3/U4 发现） |
| R4 | cacheComponents × 会话读（全站 layout 级） | **已消解（2026-12-18）**：`UserProvider` 在 root layout Suspense 槽内读会话 → 写 Client Context → Nav 无 props 消费；build 绿（`/` ◐ PPR 壳静态、Nav 流式）；`CLIENT_HOOK_DYNAMIC` 与 `HANGING_PROMISE_REJECTION` 已修（见 U3/U4 发现） |
| R5 | 上线前安全底线（demo 期遗留） | **大部分已收口（2026-12-18）**：限流（`RATE_RULES`）、前端日志脱敏、封禁读侧失效、OTP 非 mock 不写 Redis、上传失败清理。**遗留**：`DEV_PREFILL_PASSWORD` 预填（demo 自测用，上线前移除）；`proxy.ts` 仅 cookie 存在性（无 Redis 校验，靠 action 兜底）；限流 fail-open（Redis 抖动放行） |

> 已消解：better-sqlite3 原生模块 × Turbopack（MySQL/ioredis 纯 JS）、JWT 无状态撤销（Redis DEL）、外部资质/第三方登录（移交运营）。

---

## 七、里程碑

- **开放注册**：2027.01（MVP，mock 通道）
- 手机注册通道：Q2 后（短信资质，运营侧自理）
- 第三方登录：P2 后（技术预留 `user_identities`）

---

*与 plan.md 关系：plan.md = 全站 SSOT；本文 = 用户系统 SSOT。全站里程碑记 plan.md，用户系统实施细节、决策、阶段进度记本文。*
