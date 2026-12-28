# 部署包 · 2026-12-28 — 活动与新闻（schema 0005）

> 每次部署新建一个 `scripts/deploy/<date>/` 子文件夹隔离；本包只含本次部署所需。
> 对应 drizzle 迁移：`src/lib/db/migrations/0005_events.sql`（canonical source，一次性非幂等）。
> 代码提交：`17bafba feat(events): 活动与新闻单页（/events）+ 建表/种子 + Nav 入口`。

## 是否需要 schema 更新？

**需要，但只增不改：** 新建 2 张表 + 4 个索引，无旧表改动、无 FK、无存量数据回填。

| 表 | 列 | 索引 / 约束 |
|---|---|---|
| `event_activity`（22 列） | `id, slug, title, kicker, category, summary, description, reward, status, is_featured, sort_order, start_at, end_at, cover_image, cover_alt, cta_label, cta_href, secondary_label, secondary_href, submission_count, created_at, updated_at` | `PRIMARY (id)`、`uk_activity_slug UNIQUE (slug)`、`idx_activity_list (status, is_featured, sort_order)`、`idx_activity_window (status, start_at, end_at)` |
| `event_news`（15 列） | `id, slug, title, category, excerpt, content, cover_image, cover_alt, source, source_url, is_pinned, status, published_at, created_at, updated_at` | `PRIMARY (id)`、`uk_news_slug UNIQUE (slug)`、`idx_news_list (status, is_pinned, published_at)`、`idx_news_category (status, category, published_at)` |

需要写入**初始内容种子**（6 个活动 + 6 条新闻，均为 `published`），由 `backfill.ts` 完成。
无旧数据需要回填（两表全新）。

## 文件

| 文件 | 说明 |
|---|---|
| `migrate.ts` | **DDL 迁移**（幂等）：建 `event_activity` / `event_news` + 4 个索引；逐项查 `information_schema`，已存在则跳过；`--dry-run` 只读预览；末尾回读核验列名清单与 6 个索引/唯一键。 |
| `backfill.ts` | **初始内容种子**（幂等，**只补缺不覆盖**）：按 `slug` 检查，缺失才 `INSERT IGNORE`；`--dry-run` 列出待写入行；末尾回读核验种子全部在库。 |
| `README.md` | 本文件。 |

数据源：`scripts/seed-events-data.ts`（与本地 `npm run seed:events` 共用同一份数据；线上不覆盖已有行）。

## 运行（生产机，仓库根目录）

```bash
# 前提：.env.local 已指向生产库（DATABASE_URL=mysql://…/db_aion2_prod）；Node 24
# 建议先 git pull 到含本部署包的提交

# 1) 预览（只读，强烈建议先跑）
npm run migrate:events -- --dry-run
npm run backfill:events -- --dry-run

# 2) 执行：先 DDL，再种子（顺序不可颠倒：backfill 前置检查两表须存在）
npm run migrate:events
npm run backfill:events

# 3) 重跑确认幂等：应为 0 项待执行 / 0 行待写入
npm run migrate:events -- --dry-run
npm run backfill:events -- --dry-run
```

也可直接 `npx tsx scripts/deploy/2026-12-28/migrate.ts`（脚本在 `DATABASE_URL` 缺席时自动读 `.env.local`）。

## 幂等与顺序要点

- **顺序：`migrate` → `backfill`**。`backfill.ts` 启动先查两表是否存在，缺失直接报错并提示先跑 `migrate:events`。
- **幂等**：DDL 走 `information_schema` 存在性检查（表 / 索引）；种子按 `slug` 查已存在集合，只插缺失行并 `INSERT IGNORE` 兜底，**不覆盖**已存在的行（后台/人工改过的标题、时间、状态重跑不丢）。
- **--dry-run**：只做 `SELECT` 与 `information_schema` 查询，不写任何数据或结构。
- **字符集**：两表显式 `DEFAULT CHARACTER SET utf8mb4`（MySQL 8 下排序规则 `utf8mb4_0900_ai_ci`，与 `vblog_*` 建表口径一致；`0005_events.sql` 已同步钉住，保证 `npm run migrate` 与 `migrate:events` 产出逐字一致）。
- **CST 语义**：连接先 `SET time_zone = '+08:00'`；种子时间列以北京墙钟字面量写入（`2026-12-15 10:00:00.000`），与 drizzle 写入同口径。
- **零影响**：两表无 FK、不改旧表；页面未部署前新表闲置，不影响现有功能。

## 代码侧（git pull 后）

- 新增 `/events`（活动 + 新闻单页，◐ Partial Prerender）；导航新增「活动」入口（桌面 + 移动端），`/forum` 与 `/events` 均按当前路径高亮；首页「国服情报 · 全部动态」指向 `/events#news`。
- 无新增运行时依赖；无新增静态资源（主推立绘复用 `public/images/classes/gladiator.webp`，置顶新闻复用 `public/images/keyart/home-hero.webp`，均已在线）。
- **需要 `npm run build` + 重启进程**（新增路由与页面）。
- 上线后自检：`curl -I https://<域名>/events` 应为 200；页面应出现 6 个活动（主推「深渊捏脸大赛」）+ 6 条新闻（置顶「《永恒之塔 2》国服「深渊回响」版本更新公告」）。

## 回滚

```sql
DROP TABLE `event_news`, `event_activity`;
```

代码侧回退到 `9a0481c` 并 rebuild + restart 即可（新表无其他模块引用）。

## 本地演练记录（2026-12-28）

在本地开发库 `db_aion2_platform` 上备份两表数据 → `DROP TABLE` 两表（模拟线上首次部署）→ 完整走一遍：

1. `migrate:events --dry-run` → 待执行 6 项（2 表 + 4 索引），核验表未创建；
2. `migrate:events` → 6 项执行；回读核验 `event_activity` 22 列 / `event_news` 15 列、6 个索引/唯一键全 ✓；
3. `backfill:events --dry-run` → 待写入 12 行（6 活动 + 6 新闻），核验未写入；
4. `backfill:events` → 实际写入 12 行；回读 6/6、6/6 就位（已发布 6 / 全表 6）；
5. 重跑 `migrate:events` + `backfill:events` → 待执行 0 项（跳过 6）/ 待写入 0 行（实际写入 0 行）；
6. 与备份逐行比对（排除自增 id 与时间戳）→ 两表 0 差异；时间列（`start_at/end_at/published_at`）字面量与备份一致；
7. **只补缺不覆盖**验证：手工改 `event_activity.title` 后重跑 `backfill:events` → 0 行写入，标题保留；
8. **DDL 等价性**：用 `0005_events.sql` 原文另建 `*_ref` 表后 `SHOW CREATE TABLE` 归一化比对 → 两表与 `migrate:events` 产出 **IDENTICAL**（列 / 默认值 / 索引 / 排序规则全同）；
9. 用 `npm run migrate`（回放 0005）+ `npm run seed:events`（重构后的种子脚本）重建并写回 → 数据与备份 0 差异，`/events` 返回 200；
10. 全量质量闸门：`npm run lint` / `npx tsc --noEmit` / `npm run build` 全绿。
