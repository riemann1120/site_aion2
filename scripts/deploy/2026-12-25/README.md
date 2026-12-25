# 部署包 · 2026-12-25 — 微博 → 论坛（schema 0004）

> 每次部署新建一个 `scripts/deploy/<date>/` 子文件夹隔离；本包只含本次部署所需。
> 对应 drizzle 迁移：`src/lib/db/migrations/0004_forum.sql`（canonical source，一次性非幂等）。

## 是否需要 schema 更新？

**需要。** 本次改版沿用 `vblog_*` 表名，只加字段，但确实改动了表结构：

| 表 | 新增列 | 新增索引 / 约束 |
|---|---|---|
| `vblog_post` | `title` varchar(120) NOT NULL、`category` varchar(24) NOT NULL DEFAULT 'general'、`last_reply_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)、`last_reply_user_id` int unsigned NULL、`is_pinned` tinyint unsigned NOT NULL DEFAULT 0、`is_locked` tinyint unsigned NOT NULL DEFAULT 0 | `idx_post_list (is_pinned, last_reply_at)`、`idx_post_category (category, last_reply_at)`、`idx_post_last_reply_user (last_reply_user_id)`、`fk_post_last_reply_user → user_info.id ON DELETE SET NULL` |
| `vblog_comment` | `floor` int unsigned NOT NULL | `uk_comment_post_floor (post_id, floor)` |

旧数据需回填：`title`（正文前 60 字，空则「无标题」）、`last_reply_at`（最新未删评论时间，否则 `created_at`）、`last_reply_user_id`（最新未删评论作者）、`floor`（帖内 1 起楼层号）、`vblog_topic.post_count`（按实际可见主题数重算，消除旧计数漂移）。

## 文件

| 文件 | 说明 |
|---|---|
| `migrate.ts` | **DDL 迁移**（幂等）：逐项查 `information_schema`，已存在则跳过；`--dry-run` 只读预览。 |
| `backfill.ts` | **数据回填 + 收尾 DDL**（幂等）：`WHERE` 只更新与目标值不同的行，重跑 0 行受影响；末尾建 `uk_comment_post_floor` 并去 `title`/`floor` 的 DEFAULT 对齐 `schema.ts`；`--dry-run` 只读预览。 |

## 运行（生产机，仓库根目录）

```bash
# 前提：.env.local 已指向生产库（DATABASE_URL）；且已有 9 张 vblog_* 表
#       （首部署 = scripts/deploy/2026-12-10/migrate.ts）。

# 1) 预览（只读，强烈建议先跑）
npm run migrate:forum -- --dry-run
npm run backfill:forum -- --dry-run

# 2) 执行：先 DDL，再回填（顺序不可颠倒）
npm run migrate:forum
npm run backfill:forum

# 3) 重跑确认幂等：均应为 0 项待执行 / 0 行待回填
npm run migrate:forum -- --dry-run
npm run backfill:forum -- --dry-run
```

也可直接 `npx tsx scripts/deploy/2026-12-25/migrate.ts`（脚本在 `DATABASE_URL` 缺席时自动读 `.env.local`）。

## 幂等与顺序要点

- **顺序：`migrate` → `backfill`**。`uk_comment_post_floor` 唯一索引由 `backfill.ts` 在楼层号分配完成后创建——旧评论 `floor` 全为 0，若提前建唯一键会撞键。
- **幂等**：DDL 走 `information_schema` 存在性检查；回填每条 UPDATE 都带 `WHERE NOT (col <=> target)`，只改不一致的行；`floor` 回填以该帖 `MAX(floor)` 为偏移，中途失败续跑不会撞唯一键。多次执行结果一致、不报错。
- **--dry-run**：只做 `SELECT` 统计与 `information_schema` 查询，不写任何数据或结构；输出待执行项 / 待回填行数。
- **CST 语义**：连接先 `SET time_zone = '+08:00'`，与 U2f 约定一致。

## 代码侧（git pull 后）

- 导航「微博」→「论坛」；`/forum`、`/forum/new`、`/forum/[id]`；旧 `/weibo*` 308 重定向到 `/forum*`。
- 主题列表 / 详情楼层 / 回复 / 点赞 / 转发（生成新主题）/ 搜索 / 个人页 / 标签页全部切换为论坛语义。
- 无新增运行时依赖；配图目录 `public/uploads/` 沿用既有 nginx 直出方案（见 2026-12-10 部署包 README）。

## 本地演练记录（2026-12-25）

在恢复为迁移前结构的本地库上完整演练：
1. `migrate --dry-run` → 11 项待执行，核验 `information_schema` 无新增列；
2. `migrate` → 11 项执行 + 18/9 列核验通过；
3. `backfill --dry-run` → 115 行待回填 + 3 项收尾 DDL，核验数据未变；
4. `backfill` → 回填收敛（空标题 0 / 未分配楼层 0 / last_reply_at·user_id·topic_count 不一致 0），DDL 与备份逐字一致、公共列 0 差异；
5. 重复执行 `migrate` + `backfill` → 0 项 / 0 行；模拟楼层号重置续跑 → 正确续派不撞唯一键；
6. 全量质量闸门：`lint` / `tsc --noEmit` / `build` / `design.md lint` 全绿，`smoke` 142/142。
