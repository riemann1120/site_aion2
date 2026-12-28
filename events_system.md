---
title: 活动系统（Events）— 子系统 SSOT（数据模型 + 权限设计）
target: /events 活动与新闻（第一期已实现）· 站内投稿与投票（第二期设计）· 后台管理（第三期设计）
date: 2026-12-28
status: 第一期 ✅（建表 + 公开页，已提交）；第二/三期 = 设计稿（Q1–Q5 已于 2026-12-28 拍板采用默认，Q6 待定；详情页 / 投稿投票 / 后台暂缓实施）
---

# 活动系统（Events）— 子系统 SSOT

> 作用等同 `plan.md` / `user_system.md` / `vblog_system.md` / `maps_system.md`。
> 第一期（2026-12-28）：`event_activity` + `event_news` 两表 + `/events` 公开页（活动 + 新闻单页两板块）。
> 第二期：站内投稿 + 投票（设计已定稿，Q1–Q5 采用默认；**暂缓实施，不建表、不写代码**）。第三期：后台管理（活动/新闻 CRUD、投稿审核、投票配置；设计稿，暂缓实施）。详情页同样暂缓。

---

## 一、定位与范围

### 1.1 路由与形态

| 路由 | 名称 | 形态 | 状态 |
|---|---|---|---|
| `/events` | 活动与新闻（单页两板块） | 资讯 / 社交流：卡片 bento + 编辑式列表 | ✅ 第一期 |
| `/events/[slug]` | 活动详情页 | 资料页 | ⏳ 后续（当前用「活动说明弹窗」承接全文） |
| `/events/news/[slug]` | 新闻详情页 | 资料页 | ⏳ 后续（当前用「新闻阅读弹窗」承接全文） |
| `/admin/events` | 后台：活动/新闻/投稿/投票管理 | 工具页 | ⏳ 第三期 |

### 1.2 页面结构（第一期实现）

1. **刊头**：`EVENTS & NEWS` 眉标 + h1「活动」+ 导语；右侧「当前赛季（`CURRENT_SEASON` 常量）」「活动/新闻计数锚点」「更新于 YYYY.MM.DD」。
2. **活动区**（`#events`）：
   - 主推大卡（`is_featured=1` 中排序最前、且未结束的一张；7/12 列）：`cover_image` 立绘 + 径向淡光 + 左/下渐隐遮罩 + 状态胶囊/分类 + kicker/标题/简介/CTA + 数据行（投稿截止 / 剩余倒计时 / 已投稿）。
   - 右侧双卡（5/12 列，上下两张）：进行中在前、即将开始在后，同状态按 `sort_order`；`02 / 03` 编号、状态/分类、标题、简介、截止或开启时间 + 剩余 + 文字 CTA。
   - 往期回顾：已结束活动按 `end_at` 倒序，最多 `PAST_ACTIVITY_LIMIT=3` 条；点击同样开说明弹窗。
3. **新闻区**（`#news`，全宽明暗带 `bg-abyss-deep` + `border-y`）：
   - 分类 chips（全部 / 官方公告 / 版本更新 / 赛事活动 / 社区动态，带计数；**客户端即时过滤**，不发请求）。
   - 置顶横向大卡（`is_pinned=1` 中发布时间最新的一条；`cover_image` 缩略图 + 摘要 + 阅读全文）。
   - 编辑式日期列表行（日 / 年月 + 分类徽章 + 标题 + 一行摘要 + 箭头）；当前最多 `NEWS_PAGE_SIZE=6` 条（含置顶）。
4. **弹窗**（`EventDialog`，移动端底部抽屉 / 桌面居中）：
   - 活动「查看活动 / 活动规则」→ 展示时间、奖励、投稿数、`description` 分段正文；
   - 新闻卡片 / 列表行 → 展示分类、日期、来源、`content` 分段正文（+ 可选官方原文链接）。
   - `cta_href` / `secondary_href` 非空时改渲染 `<a>`（`http(s)` 外链新开，站内路径直接跳）。
5. **导航**：Nav 在「论坛」后新增「活动」；当前页高亮由页面内 `<NavPath path="/events" />` 挂载时派发 `aion2:nav-active` 事件，Nav 监听设置（**不在 layout 级客户端组件用 URL hook**，规避 cacheComponents 下 `CLIENT_HOOK_DYNAMIC`）。

### 1.3 功能清单

| # | 功能 | 状态 |
|---|---|---|
| F1 | 活动卡片（主推 / 侧栏 / 往期）按时间窗口派生状态 | ✅ 第一期 |
| F2 | 新闻置顶 + 列表 + 分类筛选 + 计数 | ✅ 第一期 |
| F3 | 活动说明弹窗 / 新闻阅读弹窗（ESC / 遮罩 / 关闭按钮） | ✅ 第一期 |
| F4 | Nav「活动」入口 + 当前页高亮；首页「全部动态」→ `/events#news` | ✅ 第一期 |
| F5 | 主推卡倒计时（服务端初值 + 客户端 30s 刷新） | ✅ 第一期 |
| F6 | 站内投稿 + 投票（登录、审核、每日限额、防刷） | ⏳ 第二期（§五设计） |
| F7 | 后台：活动/新闻 CRUD、投稿审核、投票配置、审计日志 | ⏳ 第三期（§六设计） |

### 1.4 明确不做（第一期）

- 不做详情路由（用户拍板「详情页先放一放」）；不做投稿/投票交互（只留数据模型与权限设计）。
- 不做「全部活动 / 全部新闻 / 全部往期」列表页（无死链：头部改为计数摘要，不放假链接）。
- 不做活动日历、预约提醒（二期可选，见 Q6）。

---

## 二、第一期实现现状

### 2.1 代码位置

| 文件 | 职责 |
|---|---|
| `src/lib/db/schema.ts` | `eventActivity` / `eventNews` 表定义 + 类型导出（文件末尾「活动系统数据模型」段） |
| `src/lib/db/migrations/0005_events.sql` | 建表 + 索引（一次性迁移；`meta/_journal.json` idx 5） |
| `src/lib/events/constants.ts` | 分类枚举与中文标签、`CONTENT_STATUSES`、`ACTIVITY_PHASES`、`CURRENT_SEASON`、页大小常量 |
| `src/lib/events/types.ts` | `ActivityView` / `NewsView` / `EventsPageData` 等可序列化视图类型 |
| `src/lib/events/dal.ts` | `getEventsPageData(now?)`：一次取齐活动/新闻/计数/分类统计；时间格式化与 phase 派生 |
| `src/lib/events/format.ts` | `formatRemaining` / `formatCount` / `splitParagraphs`（服务端与客户端共用纯函数） |
| `src/components/events/EventsContent.tsx` | 服务端组件：`await io()` → 查库 → 刊头 + 两区块 |
| `src/components/events/ActivityShowcase.tsx` | 客户端：活动 bento、往期、倒计时、活动说明弹窗 |
| `src/components/events/NewsSection.tsx` | 客户端：分类筛选、置顶卡、列表行、新闻阅读弹窗 |
| `src/components/events/EventDialog.tsx` | 通用弹窗（ESC / 遮罩 / 锁滚动 / 焦点到关闭按钮） |
| `src/components/events/EventsSectionHead.tsx` / `EventsSkeleton.tsx` | 区块头部 / Suspense 占位 |
| `src/app/events/page.tsx` | 路由壳（metadata + `NavPath` + `<Suspense>` + `Footer`） |
| `src/components/Nav.tsx` / `NavPath.tsx` | 导航入口 + 当前页高亮事件 |
| `scripts/seed-events.ts` | 种子数据（按 slug 幂等 upsert；`npm run seed:events`） |

### 2.2 数据流与渲染约束

- `/events` = 静态壳（Nav / Footer / 骨架）→ `<Suspense>` 槽内 `EventsContent` 查库流式渲染。
- **cacheComponents 时间约束**：`getEventsPageData()` 用 `nowCst()` 判活动 phase；预渲染期读 `Date.now()` 会触发 `blocking-prerender-current-time` → `EventsContent` 开头 `await io()`（`next/cache`）退出静态壳，由 `EventsSkeleton` 兜底。
- **时间口径**：库内 `datetime(3)` = UTC+8 墙钟（伪 UTC Date）；DAL 用 `nowCst()` 比较 phase，展示串用 `toISOString()` 切片；传给客户端的倒计时用**真实 epoch**（伪 UTC ms − `CST_OFFSET_MS`）。
- **倒计时无 hydration mismatch**：首屏文本由服务端 `formatRemaining(remainingMs).long` 作为 prop 传入，挂载后每 30s 用 `Date.now()` 刷新。
- **样式**：全部走 `globals.css` 语义令牌（`bg-surface` / `text-ink-dim` / `text-jade` / `text-azure` / `text-gold-soft` / `border-line`…），复杂渐变用内联 `style` 引用 `var(--c-*)`；无新增令牌、无硬编码 hex。

---

## 三、数据模型（第一期 · 已建表）

### 3.1 `event_activity` — 站内运营活动

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | int unsigned AI PK | 主键 |
| `slug` | varchar(80) NOT NULL **UNIQUE** | 锚点 / 未来 `/events/<slug>`；小写短横线 |
| `title` | varchar(120) NOT NULL | 标题 |
| `kicker` | varchar(80) NOT NULL DEFAULT '' | 眉标（`Vol.01 / Season 1`） |
| `category` | varchar(24) NOT NULL DEFAULT 'creative' | 分类 key（见 3.3） |
| `summary` | varchar(500) NOT NULL DEFAULT '' | 卡片简介（1–2 句） |
| `description` | text NULL | 活动说明正文（规则/奖励/参与方式；`\n\n` 分段） |
| `reward` | varchar(255) NOT NULL DEFAULT '' | 奖励摘要 |
| `status` | varchar(16) NOT NULL DEFAULT 'draft' | 内容生命周期：`draft / published / archived` |
| `is_featured` | tinyint unsigned NOT NULL DEFAULT 0 | 主推大卡（1 = 是） |
| `sort_order` | int NOT NULL DEFAULT 0 | 排序权重（小的在前） |
| `start_at` | datetime(3) NOT NULL | 开始时间（晚于 now = 即将开始） |
| `end_at` | datetime(3) NOT NULL | 结束时间（早于 now = 已结束） |
| `cover_image` | varchar(512) NOT NULL DEFAULT '' | 封面/立绘 URL（空 = 无图卡） |
| `cover_alt` | varchar(160) NOT NULL DEFAULT '' | 封面 alt |
| `cta_label` / `cta_href` | varchar(32) / varchar(512) | 主按钮文案/链接（空 href = 开说明弹窗） |
| `secondary_label` / `secondary_href` | varchar(32) / varchar(512) | 次按钮（同上） |
| `submission_count` | int unsigned NOT NULL DEFAULT 0 | 投稿数（冗余计数；二期投稿功能维护） |
| `created_at` / `updated_at` | datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) | 创建 / 更新 |

索引：`uk_activity_slug (slug)` · `idx_activity_list (status, is_featured, sort_order)` · `idx_activity_window (status, start_at, end_at)`。

**展示状态派生（不落库）**：`now < start_at` → `upcoming`（即将开始 · azure）；`start_at ≤ now ≤ end_at` → `active`（进行中 · jade）；`now > end_at` → `ended`（已结束 · ink-faint）。`status` 只表达内容生命周期，二者正交。

### 3.2 `event_news` — 官方新闻

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | int unsigned AI PK | 主键 |
| `slug` | varchar(120) NOT NULL **UNIQUE** | 未来 `/events/news/<slug>` |
| `title` | varchar(160) NOT NULL | 标题 |
| `category` | varchar(24) NOT NULL DEFAULT 'announcement' | 分类 key（见 3.3） |
| `excerpt` | varchar(400) NOT NULL DEFAULT '' | 摘要（列表一行 / 卡片两行） |
| `content` | text NULL | 正文（`\n\n` 分段） |
| `cover_image` / `cover_alt` | varchar(512) / varchar(160) | 缩略图（置顶大卡用） |
| `source` / `source_url` | varchar(64) / varchar(512) | 来源名 / 官方原文链接 |
| `is_pinned` | tinyint unsigned NOT NULL DEFAULT 0 | 置顶（多条取发布时间最新） |
| `status` | varchar(16) NOT NULL DEFAULT 'draft' | `draft / published / archived` |
| `published_at` | datetime(3) NOT NULL | 对外发布时间（列表倒序 + 日期展示口径） |
| `created_at` / `updated_at` | datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) | 创建 / 更新 |

索引：`uk_news_slug (slug)` · `idx_news_list (status, is_pinned, published_at)` · `idx_news_category (status, category, published_at)`。

### 3.3 枚举（单源 = `src/lib/events/constants.ts`）

- 活动分类：`creative` 创意赛事 · `guide` 攻略征集 · `fashion` 外观搭配 · `race` 竞速挑战 · `community` 社区征集。
- 新闻分类：`announcement` 官方公告（gold）· `update` 版本更新（azure）· `event` 赛事活动（jade）· `community` 社区动态（中性）。
- 内容状态：`draft` / `published` / `archived`；展示状态：`upcoming` / `active` / `ended`。

### 3.4 初始化与运维

```bash
# 本地开发
npm run migrate          # 应用 0005_events.sql（一次性；本地 / 线上各一次）
npm run seed:events      # 种子（6 活动 + 6 新闻；按 slug 覆盖 upsert，仅开发/演示迭代用）

# 线上部署（幂等，部署包 scripts/deploy/2026-12-28/，详见其 README）
npm run migrate:events -- --dry-run    # 预览：建表 + 4 索引（已存在则跳过）
npm run migrate:events                 # 执行 DDL + 回读核验（列 / 索引）
npm run backfill:events -- --dry-run   # 预览：待写入的种子行
npm run backfill:events                # 写入缺失种子（只补缺、不覆盖已有 slug）+ 回读核验
```

- 种子数据单源 = `scripts/seed-events-data.ts`（`seed:events` 与 `backfill:events` 共用）。
- 线上重跑 `backfill:events` 不会覆盖后台/人工改过的行（slug 已存在即跳过）；重跑结果 = 0 行待写入。
- 回滚：两表为全新表，`DROP TABLE event_news, event_activity;` 即可（无存量依赖）。

---

## 四、权限设计（总体）

### 4.1 角色

沿用 `user_info.role` / `user_info.status`（不新增角色表）：

| 角色 | 判定 | 说明 |
|---|---|---|
| 游客 | 无会话 | 只读公开内容 |
| 登录用户 | 会话有效 且 `user_info.status='active'` | 读 + 二期投稿/投票 |
| 管理员 | `role='admin'` 且 `status='active'` | 全部写权限（内容 CRUD、审核、配置） |
| （预留）编辑 | `role='editor'` | 若运营需要分工：仅内容 CRUD，不含审核/配置；二期前不启用 |

### 4.2 原则

1. **读公开、写收口**：`/events` 匿名可读；所有写路径 = Server Action（或 Route Handler）+ 服务端复验会话（`getSessionUserId()`），**不信任客户端传的 userId/role**。
2. **内容写权限只认 `role='admin'`**：活动/新闻/后台 CRUD 在 **DAL/action 内** 做 `requireAdmin()` 校验（不是只隐藏按钮）；所有公开读过滤 `status='published'`。
3. **投稿归属校验**：仅作者本人可编辑/撤回自己的投稿；管理员可下架（不改作者内容）。
4. **proxy.ts 只做乐观守卫**：对需登录的写路由（如 `/events/submit`、`/events/[slug]/submit`）做 cookie 存在性重定向到 `/login?next=`；真实会话与角色校验在 action/DAL 内完成。matcher 必须用 `:path+` 而非 `:path*`（见 `user_system.md` U3 发现 #2）。
5. **幂等与防重**：投票/点赞类写路径依赖 DB 唯一索引兜底（见 §5.2）；唯一键冲突按「已操作」幂等返回，不报 500。
6. **审计**：管理员的内容变更与审核操作写审计日志（第三期 `event_moderation_log`）。

### 4.3 权限矩阵（覆盖第一期 + 第二/三期设计）

| 操作 | 游客 | 登录用户 | 管理员 | 备注 |
|---|:---:|:---:|:---:|---|
| 浏览 `/events`（活动 + 新闻） | ✅ | ✅ | ✅ | 仅 `status='published'` |
| 打开说明/正文弹窗 | ✅ | ✅ | ✅ | 当前承接详情页 |
| 查看草稿（`?preview=1`） | ❌ | ❌ | ✅ | 第三期 |
| 投稿（进行中活动） | ❌ | ✅ | ✅ | 需 `status='active'` 且活动 `allow_submission=1` |
| 编辑 / 撤回自己的投稿 | ❌ | ✅（本人） | ✅ | 仅 `pending` / `approved` 可撤回 |
| 查看自己的待审/驳回投稿 | ❌ | ✅（本人） | ✅ | 公开列表只显示 `approved` |
| 投票 | ❌ | ✅ | ✅ | 窗口内、非本人作品、每日限额 |
| 查看票数 | ✅ | ✅ | ✅ | 不公开投票人明细 |
| 审核投稿（通过/驳回） | ❌ | ❌ | ✅ | 记录 `reviewer_id` / `reject_reason` |
| 活动 / 新闻 CRUD、置顶、主推 | ❌ | ❌ | ✅ | DAL 内 `requireAdmin()` |
| 投票规则配置 / 活动统计导出 | ❌ | ❌ | ✅ | 第三期 |

---

## 五、第二期设计：站内投稿与投票（未建表）

### 5.1 规则假设（Q1–Q5 已拍板 2026-12-28，均采用建议默认；Q6 待定）

- **投稿**：登录用户对「进行中」且开启投稿的活动提交作品（标题 + 说明 + 1–4 张图）；进入 `pending` 待审；管理员通过后 `approved` 才公开展示并进入投票池；驳回需填理由，作者可修改后重提（或新建）。
- **投票**：活动可单独配置投票窗口（默认 = 活动窗口）；每用户每日票数上限（默认 3）；同一作品每日最多 1 票；**不能投自己的作品**；投票不可撤销（防刷，建议）；票数实时冗余在 `event_submission.vote_count`。
- **阶段**：`投稿期 / 投票期 / 公示期` 由时间列派生（`start_at` / `vote_start_at` / `vote_end_at` / `end_at`），不落库。

### 5.2 表设计（迁移 0006 草案，本期不建）

**`event_activity` 增列**：

```sql
ALTER TABLE `event_activity`
  ADD COLUMN `allow_submission` tinyint unsigned NOT NULL DEFAULT 0 AFTER `submission_count`,
  ADD COLUMN `allow_vote` tinyint unsigned NOT NULL DEFAULT 0 AFTER `allow_submission`,
  ADD COLUMN `vote_start_at` datetime(3) NULL AFTER `allow_vote`,
  ADD COLUMN `vote_end_at` datetime(3) NULL AFTER `vote_start_at`,
  ADD COLUMN `vote_daily_limit` int unsigned NOT NULL DEFAULT 3 AFTER `vote_end_at`,
  ADD COLUMN `max_submissions_per_user` int unsigned NOT NULL DEFAULT 1 AFTER `vote_daily_limit`;
```

**`event_submission` — 投稿作品**：

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | int unsigned AI PK | |
| `activity_id` | int unsigned NOT NULL | FK → `event_activity.id` CASCADE |
| `user_id` | int unsigned NOT NULL | FK → `user_info.id` CASCADE |
| `title` | varchar(120) NOT NULL | 作品名（2–60 字应用层校验） |
| `description` | varchar(1000) NOT NULL DEFAULT '' | 作品说明 |
| `status` | varchar(16) NOT NULL DEFAULT 'pending' | `pending / approved / rejected / withdrawn` |
| `vote_count` | int unsigned NOT NULL DEFAULT 0 | 票数（冗余计数，事务内 ±1，GREATEST 防负） |
| `reviewer_id` | int unsigned NULL | 审核人 → `user_info.id` SET NULL |
| `reviewed_at` | datetime(3) NULL | 审核时间 |
| `reject_reason` | varchar(255) NOT NULL DEFAULT '' | 驳回理由 |
| `created_at` / `updated_at` | datetime(3) | |
| `deleted_at` | datetime(3) NULL | 软删（作者撤回 = withdrawn 或软删，二选一，建议 withdrawn + 保留记录） |

索引：`idx_submission_list (activity_id, status, vote_count)`（投票榜/展示墙）、`idx_submission_user (user_id, created_at)`、`idx_submission_review (status, created_at)`（审核队列）。
应用层约束：每活动每人有效投稿数（非 withdrawn/rejected）≤ `max_submissions_per_user`（事务内 `SELECT COUNT(*) ... FOR UPDATE` 或用户维度唯一计数行）。

**`event_submission_image` — 作品配图（≤4）**：

| 列 | 类型 | 说明 |
|---|---|---|
| `id` / `submission_id` (FK CASCADE) / `url` varchar(512) / `thumb_url` varchar(512) NULL / `sort_order` tinyint / `width` int NULL / `height` int NULL / `created_at` | | 复用 `vblog_post_image` 形态与 `lib/weibo/upload.ts` 上传/缩略图管线 |

**`event_vote` — 投票记录**：

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | int unsigned AI PK | |
| `activity_id` | int unsigned NOT NULL | FK → `event_activity.id` CASCADE（冗余，便于按活动计数/清理） |
| `submission_id` | int unsigned NOT NULL | FK → `event_submission.id` CASCADE |
| `user_id` | int unsigned NOT NULL | FK → `user_info.id` CASCADE |
| `vote_date` | date NOT NULL | 北京日期（`nowCst()` 的 YYYY-MM-DD），每日限额计数维度 |
| `created_at` | datetime(3) | |

索引：`uk_vote (activity_id, user_id, submission_id)`（同作品只能投一次）· `idx_vote_daily (activity_id, user_id, vote_date)`（当日已投票数）· `idx_vote_submission (submission_id)`。

**投票写路径（事务 + 配额）**：

1. 服务端校验：会话 active → 活动 `published` + `allow_vote=1` + 在 `[vote_start_at, vote_end_at]` 内 → 作品 `approved` 且属于该活动 → `submission.user_id !== viewerId`。
2. 配额预占：Redis `INCR vote:quota:{activityId}:{userId}:{yyyymmdd}`（首次 `EXPIRE 48h`），> `vote_daily_limit` → 拒绝并 `DECR`。
3. DB 事务：`INSERT INTO event_vote`（唯一键冲突 → 回滚配额并返回「已投过」）→ `UPDATE event_submission SET vote_count = vote_count + 1`。
4. 任一步失败 → 回滚配额；Redis 不可用时降级为 DB `COUNT(*)` 校验（允许少量并发超额，不阻断投票）。

**投稿写路径**：校验活动窗口/开关/限额 → 上传图片（≤4，单图 ≤5MB，重编码去 EXIF）→ 事务插入 `event_submission`（pending）+ 图片行 → 提交成功不立即展示，提示「审核通过后公开」。审核通过：`UPDATE status='approved', reviewer_id, reviewed_at` + `event_activity.submission_count + 1`（事务）；驳回/撤回对称回退。

### 5.3 投稿状态机

```
pending ──通过──▶ approved ──作者撤回──▶ withdrawn
   │                 │
   ├──驳回──▶ rejected        └──管理员下架──▶ rejected(或 hidden)
   └──作者撤回──▶ withdrawn
rejected / withdrawn ──作者修改重提──▶ pending
```

公开可见 = `approved AND deleted_at IS NULL`；作者可见自己的全部状态；管理员可见全部。

### 5.4 防刷与风控

- 投票：Redis 限流每用户每分钟 ≤ 10 次（`INCR + EXPIRE` 分桶，沿用 `lib/auth/rate-limit.ts` 形态）；同 IP 多账号集中投票记录审计并支持后台按活动导出排查。
- 幂等：`uk_vote` 唯一索引兜底；Server Action 重试不重复计数。
- 时间判定一律服务端 `nowCst()`；前端倒计时仅展示。
- 图片：类型白名单 + 大小上限 + 服务端重编码（复用现有上传管线）；文件名随机化。
- 审核：驳回必填理由；审核与下架写 `event_moderation_log`（`id, admin_id, target_type, target_id, action, reason, created_at`，第三期随后台一起建）。
- 作者可见性：待审/驳回作品不出现在公开列表与榜单，避免「未审内容泄漏」。

### 5.5 待拍板问题（决策记录）

2026-12-28：**Q1–Q5 全部采用建议默认**；Q6 未拍板，不纳入第二期范围。第二期实施时以本表「结论」列为准。

| # | 问题 | 建议默认 | 结论 |
|---|---|---|---|
| Q1 | 每活动每人投稿上限 | 1 件（`max_submissions_per_user=1`，后台可调） | ✅ 采用默认（2026-12-28） |
| Q2 | 投票是否可撤销 | 不可撤销（防刷；如需改票=先取消再投，二期不做） | ✅ 采用默认（2026-12-28） |
| Q3 | 是否公开投票人明细 | 不公开，只展示票数 | ✅ 采用默认（2026-12-28） |
| Q4 | 是否引入评委加权 / 官方评审通道 | 二期先纯人气投票；加权留列/后期 | ✅ 采用默认（2026-12-28） |
| Q5 | 作品图片数量与大小 | ≤4 张，单图 ≤5MB（沿用现有 8MB body 限制） | ✅ 采用默认（2026-12-28） |
| Q6 | 是否要「预约提醒」 | 二期可选：`event_activity_reminder (activity_id, user_id, created_at)` UNIQUE(activity_id,user_id)；本期卡片统一「查看活动」 | ⏳ 待定（不纳入第二期，需要时再加表） |

---

## 六、第三期：后台管理（设计要点）

> 后台系统的完整设计已独立为 **`admin_system.md`**（白名单/权限组/审核流/预览/发布缓存/布局/DDL 草案）；本节仅保留活动模块视角的要点，如有冲突以 `admin_system.md` 为准。

- 路由：`/admin/events`（活动列表 + 表单）、`/admin/events/news`（新闻）、`/admin/events/submissions`（审核队列）、`/admin/events/[id]/votes`（投票统计）。
- 守卫：`proxy.ts` matcher 拦 `/admin/:path+` 做 cookie 乐观重定向；布局/页面 `getSessionUser()` 校验 `role==='admin'`，非管理员 404/重定向；所有写 action 内 `requireAdmin()` 复验。
- 活动表单字段 = §3.1 全列；保存时若 `is_featured=1`，事务内把其它活动 `is_featured=0`（同一时间仅一张主推）；`status` 切换 draft/published/archived；发布前校验 `start_at < end_at`、`slug` 合法且唯一。
- 新闻表单 = §3.2 全列；置顶可多条，列表取最新一条；`published_at` 可回填历史日期。
- 投稿审核：按活动/状态筛选，批量通过/驳回（驳回理由必填），支持预览作品图；审核写审计日志。
- 草稿预览：`/events?preview=1` 仅管理员可见 `draft/archived`（DAL 增加 `includeUnpublished` 开关，仅当 `requireAdmin` 通过）。
- 删除策略：活动/新闻优先 `archived`（软下架）；物理删除仅限无投稿/无引用的记录（或级联软删）。

---

## 七、验收与运维

- 本地启动：`npm run migrate` → `npm run seed:events` → `npm run dev` → `http://localhost:3000/events`。
- 质量门禁：`npm run lint && npx tsc --noEmit && npm run build`；截图基线 `docs/events-baseline/`（1440 / 390 / 360 × 深/浅）。
- 迁移：`0005_events.sql` 为一次性迁移（表已存在会报错）；线上部署包留待上线前补 `scripts/deploy/<date>/`（仿 2026-12-25 幂等写法）。
- 数据维护：当前无后台，改数据走 SQL 或改 `scripts/seed-events.ts` 后重跑（**种子会按 slug 覆盖**，后台上线后停用）。
- 与首页关系：首页 `NewsTicker` 的「全部动态」已指向 `/events#news`；首页静态新闻条目暂未接入 `event_news`（后续可替换为查库）。
