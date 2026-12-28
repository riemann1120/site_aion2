# 部署包 · 2026-12-28-admin — 后台系统（schema 0006 / P0–P3）

> 每次部署新建一个 `scripts/deploy/<date>/` 子文件夹隔离；本包只含本次部署所需。
> 对应 drizzle 迁移：`src/lib/db/migrations/0006_admin.sql`（canonical source，一次性非幂等）。
> 覆盖提交：`38d998a..c1b481d`（线上上次推送点 → 后台系统 P0–P3）+ 本部署包提交。

## 是否需要 schema 更新？

**需要，但只增不改：** 新建 6 张后台表（含 13 个主键/索引/唯一键、4 个外键），无旧表结构改动，无存量数据回填。

| 表 | 列数 | 说明 |
|---|---|---|
| `admin_user` | 6 | 后台白名单（`user_id` FK → `user_info.id`，`status = active/disabled`） |
| `admin_group` | 7 | 权限组（`id=1` 超级管理员 `is_system=1`，恒全部权限且不可删改） |
| `admin_group_member` | 4 | 组成员（多对多，FK → `admin_group.id` / `admin_user.user_id`） |
| `admin_group_permission` | 3 | 组权限（权限键单源 = `src/lib/admin/permissions.ts`） |
| `admin_revision` | 13 | 审核单（新建/修改统一快照 `payload`；`base_updated_at` 冲突检测） |
| `admin_audit_log` | 9 | 审计日志（best-effort，含 IP 与 JSON detail） |

需要写入**默认组与组权限种子**：3 个默认组 + 6 条组权限，由 `backfill.ts` 完成。
**绝不自动创建任何 `admin_user` 白名单**：生产首个超管必须由运维显式执行 `admin:grant -- <username> --super`。

## 文件

| 文件 | 说明 |
|---|---|
| `migrate.ts` | **DDL 迁移**（幂等）：按依赖顺序建 6 表；逐项查 `information_schema`，已存在则跳过；前置检查 `user_info` 表存在；`--dry-run` 只读预览；apply 后回读核验 6 表列名清单、13 个 KEY、4 个 FK。 |
| `backfill.ts` | **默认组与权限种子**（幂等，**只补缺不覆盖**）：按 `id` / 名称与 `(group_id, permission)` 检查，缺失才 `INSERT IGNORE`；不修改已调整的组名、描述与权限矩阵；`--dry-run` 只读预览；apply 后回读核验并打印当前白名单人数。 |
| `README.md` | 本文件。 |

## 运行（生产机，仓库根目录）

```bash
# 前提：.env.local 已指向生产库；Node 24；git pull 到含本部署包的提交

# 1) 预览（只读，强烈建议先跑）
npm run migrate:admin -- --dry-run
npm run backfill:admin -- --dry-run   # 表未建时会提示先跑 migrate:admin，属预期

# 2) 执行：先 DDL，再默认组/权限种子（顺序不可颠倒）
npm run migrate:admin
npm run backfill:admin

# 3) 重跑确认幂等：应为 0 项待执行 / 0 行待写入
npm run migrate:admin -- --dry-run
npm run backfill:admin -- --dry-run

# 4) 授予首个超级管理员（<username> 为 user_info.username 精确匹配，且须为 active 用户）
npm run admin:grant -- <你的站内用户名> --super
# 如需撤销：npm run admin:revoke -- <username> [--dry-run]
```

也可直接 `npx tsx scripts/deploy/2026-12-28-admin/migrate.ts`（脚本在 `DATABASE_URL` 缺席时自动读 `.env.local`）。

## 幂等与顺序要点

- **顺序：`migrate` → `backfill` → `admin:grant`**。`backfill.ts` 启动先查 `admin_group` / `admin_group_permission` 是否存在，缺失直接报错并提示先跑 `migrate:admin`。
- **幂等**：DDL 走 `information_schema` 存在性检查；种子按 id/名称/权限键查已存在集合，只插缺失行并 `INSERT IGNORE` 兜底，**不覆盖**后台里已调整的组权限矩阵。
- **`--dry-run`**：只做 `SELECT` 与 `information_schema` 查询，不写任何数据或结构。
- **字符集**：6 表显式 `DEFAULT CHARACTER SET utf8mb4`（MySQL 8 下排序规则 `utf8mb4_0900_ai_ci`），与 `0006_admin.sql` 产出逐字一致。
- **CST 语义**：连接先 `SET time_zone = '+08:00'`；`datetime(3)` 存北京墙钟字面量，与 drizzle 写入同口径。
- **零影响**：只新增后台表，对线上既有用户 / 活动 / 新闻数据零影响；代码未部署前新表闲置。

## 代码侧（git pull 后）

- 新增 `/admin` 后台（经典左右布局）、`/admin/events`、`/admin/news`、`/admin/reviews`、`/admin/media`、`/admin/system/admins`、`/admin/system/groups`、`/admin/audit`、`/admin/preview/*`；`proxy.ts` 对 `/admin/:path*` 做 cookie 乐观守卫。
- 公开页 `/events` 改走 `getEventsPageDataCached()`（`use cache` + `cacheTag("events")`）；审核通过 / 直接上线 / 下线 / 删除草稿后由 Server Action `updateTag("events")` 立即失效，**内容更新无需重新编译站点**。
- 图片上传落盘 `public/uploads/events/<yyyymm>/<16hex>.webp` 与 `.thumb.webp`（sharp 重编码 ≤1920px WebP q82 / ≤400px 缩略图 q78），目录 0755 / 文件 0644。
- 无新增 npm 依赖（sharp 已在依赖树中）；Server Actions bodySizeLimit = `8MB`。
- **本次是新增代码/路由，仍需 `npm run build` + 重启进程一次**；之后的内容修改与图片上传均免重编译。

### 线上 nginx 检查（图片上传直出）

确认 nginx 对 `/uploads/` 直出 `public/uploads/`，且 worker 用户可穿越目录：

```nginx
location ^~ /uploads/ {
    alias /path/to/site/public/uploads/;
    expires 30d;
    add_header Cache-Control "public, max-age=2592000";
}
```

```bash
# 目录权限应为 0755（站点根 → public → uploads → events → yyyymm）
namei -l /path/to/site/public/uploads/events/202612/xxxxxxxxxxxxxxxx.webp
# 上传后自检
curl -I https://<域名>/uploads/events/202612/xxxxxxxxxxxxxxxx.webp
```

### 权限与审核默认策略

- 后台准入唯一依据 = `admin_user` 白名单（`user_info.role` 不参与）；有效权限 = 各所属组权限并集；超管组 `id=1` 恒全部权限。
- 默认禁止自审；如需临时放开，设置 `ADMIN_ALLOW_SELF_REVIEW=1` 并重启进程，审计日志会带 `[自审]` 与 `detail.selfReview=true`。**生产默认不要开启。**
- 已上线内容修改走审核单，线上保持旧版直到审核通过；紧急通道「直接上线」仅超管组可用。
- 救急授权 / 撤销：`npm run admin:grant -- <username> --super [--title=岗位]`；`npm run admin:revoke -- <username> [--dry-run]`。

### 上线后自检

1. 访问 `https://<域名>/admin`（未登录跳 `/login?next=/admin`，已登录非白名单跳 `/?admin=denied`）。
2. 用首个超管登录后，侧栏可见「活动管理 / 新闻管理 / 图片库 / 审核中心 / 管理员 / 用户组与权限 / 审计日志」。
3. 在 `/admin/media` 上传一张测试图，`curl -I` 确认 `/uploads/...` 返回 200 且 `content-type: image/webp`。
4. 保存并提交一条测试活动 → `/admin/reviews` 可见预览 → 审核通过 → `/events` 立即出现新内容（无需 build）。
5. 审计日志 `/admin/audit` 记录上述操作且带 IP。

## 回滚

代码侧回退到 `38d998a` 并 `npm run build` + 重启进程即可；`proxy.ts` 不再拦截 `/admin/:path*`。
数据侧如需清理（**会丢失后台权限、审核单与审计记录，仅在确认无需保留时执行**）：

```sql
DROP TABLE `admin_audit_log`, `admin_revision`, `admin_group_permission`,
           `admin_group_member`, `admin_group`, `admin_user`;
```

公开站 `event_activity` / `event_news` 及 `public/uploads/` 无需回滚；`/events` 继续走缓存读路径可回退到 `38d998a` 的直查实现。

## 本地演练记录（2026-12-28）

在本地开发库 `db_aion2_platform` 上备份后台 6 表 → 清空（模拟线上首次部署）→ 完整走一遍：

1. `migrate:admin --dry-run` → 待执行 6 项 / 跳过 0 项，核验表未创建；
2. `backfill:admin --dry-run` → 表缺失时正确报错并提示先跑 `migrate:admin`；
3. `migrate:admin` → 6 表按序建成；回读核验 6 表列数（6/7/4/3/13/9）、13 个 KEY、4 个 FK 全 ✓；
4. `backfill:admin --dry-run` → 待写入 9 行（3 组 + 6 组权限），核验未写入；
5. `backfill:admin` → 实际写入 9/9 行；回读核验 3/3 组、6/6 权限就位，且不创建 `admin_user`；
6. 重跑 `migrate:admin --dry-run` = 0 待执行 / 6 跳过；重跑 `backfill:admin --dry-run` 与 apply 均 = 0 行；
7. `information_schema.TABLES` 抽查 `admin_user` / `admin_revision`：`InnoDB` + `utf8mb4_0900_ai_ci`；
8. E2E：后台 P0–P2 28/28 通过、P3 图片上传 11/11 通过，console 零错误；`npm run lint` / `npx tsc --noEmit` / `npm run build` 与 `npx @google/design.md lint DESIGN.md` 全绿。
