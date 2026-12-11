# 部署包 · 2026-12-14 — U6 用户中心（/account：头像 / 用户名 / 安全邮箱 / 重设密码，含 schema 0003）

> 每次部署新建一个 `scripts/deploy/<date>/` 子文件夹隔离；本包只含本次部署所需。
> 上一起 = `2026-12-13`（微博 V4，零 schema）。生产基线 = `2026-12-13` 部署后（`f82240d`）。
> 本包范围 = U6（用户中心）：`/account` 弹出层 + server actions + schema 0003。

## ⚠️ 本次**含 schema 0003**（对照 V4 零 schema）

U6 在 `user_info` 加两列（`src/lib/db/schema.ts`）：

- `security_email` varchar(320) NULL —— 安全邮箱（账号找回；`sendSecurityEmailOtpAction` / `setSecurityEmailAction`）。
- `avatar_key` varchar(255) NULL —— 头像冗余列（`extra.avatar` 同源；U6 代码当前只写 `extra.avatar`，列预留）。

迁移文件 = `src/lib/db/migrations/0003_u6_user_info.sql`（canonical DDL 存档）。
执行器 = `scripts/migrate-0003-u6.ts`（幂等：列存在即跳过 + 回读校验；`npm run migrate:0003`）。
两列均可空、无回填、无索引（安全邮箱可重复 — 多用户同邮箱合法）。

> **0001（vblog_* 9 表）+ 0002（user_info.vblog_id）线上已含**（`2026-12-12` 部署，`npm run migrate:0002`，6 用户回填）。
> 本包只补 0003。`db_aion2_prod` 实测：0001/0002 ✓，0003 ✗（本次）。

## 内容

| 文件 | 说明 |
|---|---|
| `README.md` | 本文件（升级说明 + 运行步骤）。 |
| `verify-prod.ts` | **回读核验脚本**（自包含、幂等、只读）：U6 依赖列点名（`user_info.security_email`/`avatar_key`/`extra`/`username`、`auth_credential.password_hash`）+ security_email 语义（可空、非唯一）+ D24 `user_info.vblog_id`（沿用 2026-12-12，防基线漂移）+ 行数概览。不写库。 |

## 范围（相对生产基线 `2026-12-13` / V4）

| 块 | 内容 |
|---|---|
| **schema 0003** | `user_info` + `security_email` varchar(320) NULL + `avatar_key` varchar(255) NULL（migrate:0003，幂等）。 |
| **U6 actions** | `src/app/actions/account.ts`：`setAvatarAction`（FileReader→dataURL→`extra.avatar` JSON patch）/ `getAvatarAction` / `checkUsernameAction` / `setUsernameAction` / `sendResetOtpAction`（OTP "reset"）/ `resetPasswordAction`（argon2）/ `sendSecurityEmailOtpAction`（OTP "bind"，任意邮箱）/ `setSecurityEmailAction`（verifyOtp "bind" + 落库；空串清除）。 |
| **U6 路由** | `/account`（`ƒ` 动态，`instant=false` —— 非 PPR，首访完整渲染；SSR guard `getSessionUserId` → 未登录 redirect）。 |
| **U6 组件** | `AccountClient`（弹出层，与 Login/RegisterModal 同构：mask/ESC/×；panel = 头像行 + 用户名称行 + 安全邮箱 panel + 密码设置 panel；`useCooldown` OTP 冷却）。`Nav` UserMenu + mobile「用户中心」入口。 |
| **依赖** | Redis OTP（`sendOtp`/`verifyOtp`，purpose "register"/"bind"/"reset"）；argon2（`password_hash`）；DB `user_info`（security_email/avatar_key/extra/username/vblog_id）+ `auth_credential`（password_hash）。 |

**新增 server actions（需 rebuild 注册）**：`setAvatarAction`、`getAvatarAction`、`checkUsernameAction`、`setUsernameAction`、`sendResetOtpAction`、`resetPasswordAction`、`sendSecurityEmailOtpAction`、`setSecurityEmailAction`。
**新路由**：`/account`（`ƒ` 动态，`instant=false`）。

## ⚠️ schema 0003（本次唯一 schema 变更）

- U6 触碰 `schema.ts`（+2 列）/ `migrations/0003_u6_user_info.sql`（新增）。
- **0001/0002 线上已含**（沿用）；本包只跑 **0003**。
- 0 风险：两列可空、无回填、无索引（`db_aion2_prod` 有存量行亦可加列；0 行更无虞）。

## 运行（生产机，仓库根目录）

```bash
# 前提：.env.local 已指向生产库（DATABASE_URL=mysql://…/db_aion2_prod）
# 前提：2026-12-12 包已跑过（migrate:0002）——D24 vblog_id 基线已含。
# 前提：2026-12-13 包已部署（V4，零 schema）——生产基线 = f82240d。

# ① 拉代码
git pull   # → main（HEAD 含 U6 提交链）

# ② （建议）回读核验（只读，不写库）：U6 依赖列 + D24 vblog_id
npx tsx scripts/deploy/2026-12-14/verify-prod.ts
#   security_email/avatar_key 应已 ✓（若先跑③）；vblog_id 应 ✓（2026-12-12 基线）。
#   （脚本自加载仓库根 .env.local；亦可 node --env-file=.env.local --import tsx …）

# ③ schema 0003（幂等；列存在即跳过）
npm run migrate:0003   # = node --env-file=.env.local --import tsx scripts/migrate-0003-u6.ts

# ④ 重建 + 重启（新 actions 注册 + /account 路由构建期生效）
npm run build
pm2 restart <app>   # 或 systemctl restart <unit>

# ⑤ （建议）升级后再核验一次（②重跑）：应全 ✓
npx tsx scripts/deploy/2026-12-14/verify-prod.ts
```

幂等可重跑：② 只读核验；③ 列存在即跳过；④ rebuild 重注册 actions、重建 public/ 静态表。

## ⚠️ 生产相关配置（rebuild 才生效，构建期读）

- **`serverActions.allowedOrigins: ["aion2.30cm.tech","*.30cm.tech"]`** —— 生产 CSRF 信任域，已含（U6 新 actions 同文件，一并注册）。
- **`bodySizeLimit: "8MB"`**（next.config.ts，2026-12-10 已调）—— 头像 dataURL ≤2MB，rebuild 一并带上。
- **`cacheComponents: true` + `partialPrefetching: true`**（PPR）—— `/account` 走 `instant=false` 脱离 PPR Suspense（修首访不落地）。

## ⚠️ 迁移执行器坑（已修）

`scripts/migrate-0003-u6.ts` / `migrate-0002-vblog-id.ts` 的 `createConnection` 原**未传 `allowPublicKeyRetrieval`**；生产 MySQL 8 `caching_sha2_password` 直连会报 `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`。本包已补（与 `migrate.ts` / `migrate-prod.ts` 一致）。本地 `db_aion2_prod` 副本实测 `migrate:0003` 跑通（`✓ ADD COLUMN security_email` / `✓ ADD COLUMN avatar_key` / `✓ 0003 OK`）。

## 验证（升级后自检）

```bash
# 页面可达
curl -s -o /dev/null -w "%{http_code}\n" https://aion2.30cm.tech/account        # 200（登录态）/ 307→/（未登录）
curl -s -o /dev/null -w "%{http_code}\n" https://aion2.30cm.tech/weibo          # 200（沿用前包）
```

人工验收点：
1. **头像**：`/account` 选图（FileReader→dataURL）→「头像已更新」→ 圆徽即时换（`extra.avatar`）；首字母兜底（无头像）。
2. **用户名称**：改用户名 →「确认」→ 预检 `checkUsernameAction`（占用/合法）→ 落库 + revalidate。
3. **安全邮箱**：填邮箱 →「发送验证码」（OTP "bind"，任意邮箱）→ 输 6 位 →「确认」→「安全邮箱已验证并更新」；冷却 60s 重发。
4. **重设密码**：「重设密码」→ OTP "reset" → 新密码/确认（≥8）→「确认重设」→ argon2 落 `password_hash`。
5. **弹出层**：Nav UserMenu →「用户中心」→ `/account` 弹出层（mask/ESC/×）；mobile 菜单「用户中心」入口。
6. **首访**：`/account` 直访完整渲染（`instant=false`，非 skeleton）。