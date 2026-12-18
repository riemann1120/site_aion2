---
title: 微博系统 — 子系统 SSOT（规划与实施）
target: V0–V4 MVP（发布 / feed / 互动核心闭环）
date: 2026-12-10
status: V0–V4 规划中（第一轮分析与规划完成）
---

# 微博系统 — 子系统 SSOT

> 作用等同 `plan.md` / `user_system.md`：承载微博系统的规划与实施。
> 与 `user_system.md` 并列：用户系统 SSOT = `user_system.md`，微博系统 SSOT = 本文，全站 SSOT = `plan.md`。

---

## 一、定位与目标

### 1.1 定位

微博系统 = 站点内「发布 + feed + 互动」能力层，基于已有用户系统（注册/登录完成）生长。参考新浪微博（weibo.com），大幅裁剪至核心功能。

### 1.2 MVP 核心功能（裁剪后）

| # | 功能 | 说明 | 对应微博原型 |
|---|---|---|---|
| F1 | 发微博（文字 + 图片） | 文本 ≤200 字、最多 4 图（测试期上限，常量可调）、可见性（公开/仅自己） | 发布器「写微博」 |
| F2 | 首页 feed 流 | 关注的人的微博 + 自己的，游标分页，无限滚动 | 首页信息流 |
| F3 | 个人主页 | 头像/用户名/简介 + 微博列表 + 粉丝/关注计数 | `/u/<id>` 页 |
| F4 | 关注 / 粉丝 | 关注、取关、粉丝列表、关注列表 | friendships |
| F5 | 点赞 | 对微博表态（toggle），计数 | attitudes |
| F6 | 评论 | 对微博评论（一级，无楼中楼） | comments |
| F7 | 转发 | 转发微博（引用原博卡片），计数 | reposts |
| F8 | @提及 | 文本内 `@用户名` 高亮链接（不做通知） | @提及 |
| F9 | 话题标签 | `#话题词#` 高亮链接 → 话题聚合页（轻量） | 话题 |
| F10 | 微博详情页 | 单条微博正文 + 互动区（转/评/赞）+ 评论列表 | 博文正文页 |
| F11 | 删除微博 | 作者删除自己的微博（级联清理） | 删除 |

### 1.3 长期挂钩（MVP 不做，留接口）

- **私信**（DM）— 独立子系统，用户系统已可支撑
- **通知中心** — @提及 / 评论 / 点赞 / 关注通知（可后置为 V3）
- **视频微博** — F1 发布器预留 `media[]` 多态（图片先行，视频后接）
- **超话 / 热门榜单** — 话题页的强化形态
- **信誉体系联动** — 用户 system `user_info.role` / `status` 已有钩子
- **搜索** — MVP 用 LIKE 模糊搜（V3 可接全文索引）

### 1.4 与项目运营节奏对齐

- 2027.01「开放注册」→ 用户系统 U2a/U2b/U2c 已完成 ✅
- 微博系统 MVP（V0–V4）目标：**2027.01–02**（与拉新期同步，feed 流作为内容消费主入口）
- 2027.02–03 集中拉新 → 通知中心 V3（激活留存）
- 2027.06–08 公测爆发 → 话题/超话 V4（内容运营）

---

## 二、现状与约束

| 项目 | 现状 |
|---|---|
| **用户系统** | ✅ 完成（U2d）；四表模型（`auth_credential` / `user_info` / `user_login_log` / `user_logout_log`）；Redis 会话（sid cookie，7d 滑动）；`SessionUser { id, username, role, status }` |
| **数据库** | MySQL 8.x（`db_aion2_platform` dev / `db_aion2_prod` prod）；`datetime(3)` UTC+8 墙钟；连接池 `SET time_zone='+08:00'`；`nowCst()` / `fmtCst()` SSOT |
| **ORM** | drizzle-orm 0.45.4 + mysql2；`schema.ts` 四表；`drizzle-kit generate` 出 SQL |
| **Redis** | ioredis 6.1.1；`session:{sid}`（cookie `aion2_session`，32B base64url sid，7d 滑动续期）/ `otp:*`；feed/限流可复用 |
| **框架** | Next.js 16.5.0（App Router + src + Turbopack）；`cacheComponents: true`；Server Actions（`"use server"`）；`experimental.serverActions.allowedOrigins` |
| **UI 语言** | 深蓝黑 + 金属金（`@theme` token）；`Reveal` 滚动显现；`SmartImage` 骨架屏；modal 常挂载 + `rendered` 挂载门 |
| **构建模式** | `output: 'export'` 当前注释（常规 PPR 构建）；feed 页须动态（`cookies()` 读会话）→ ◐ PPR |
| **已有组件** | `Nav`（两态：guest / logged-in `UserMenu`）、`LoginModal`、`RegisterModal`、`GoldDiamond`、`Icon` |
| **待接线** | `proxy.ts` 守卫（user_system U3 余量）；`UserProvider`（U4 余量）— 微博页需登录守卫 |
| **图片上传** | ❌ 无 OSS/S3 — MVP 方案待拍板（见 Q1） |
| **文件存储** | ❌ 无本地 `uploads/` 约定 — 与 Q1 绑定 |

### 2.1 关键约束

1. **cacheComponents × feed**：feed 页读 `cookies()` → 须在 Suspense 内（同 `HomeNav` 模式）；壳静态、feed 流式。
2. **Server Actions CSRF**：生产已配 `allowedOrigins`（`aion2.30cm.tech` / `*.30cm.tech`）。
3. **时间约定**：新表所有时间列 = `datetime(3)`，`CURRENT_TIMESTAMP(3)` 默认，应用侧 `nowCst()`。
4. **用户 FK**：微博/评论/关注均 FK → `user_info.id`（CASCADE）。
5. **时区 hook**：连接池已 `SET time_zone='+08:00'`，新表继承。
6. **Drizzle mysql-core**：`int('col', { unsigned: true })`、`varchar('col', { length: N })`、`.default(sql\`CURRENT_TIMESTAMP(3)\`)`、`$returningId()`。

---

## 三、决策表（第一轮 · 待拍板项标注）

| # | 决策 | 结论 | 理由 / 备选 |
|---|---|---|---|
| D1 | Feed 模型 | **读扩散（pull）为主** | 规模小（万级用户），读时聚合关注列表 + UNION 自身微博；无需写扩散 inbox。大 V 场景留 V4。备选：推拉结合 |
| D2 | Feed 分页 | **游标分页**（`cursor = lastSeenId`，`WHERE id < cursor ORDER BY id DESC LIMIT n`） | 无限滚动天然适配；游标 = 自增 id（单调）；无 offset 漂移 |
| D3 | 图片存储 | **✅ Q1 = A（本地磁盘）起步 + 抽象层适配 A/B 双方案**：`upload.ts` 定接口（`put(key, file) → url` / `remove(key)`），MVP 实现 = 本地 `public/uploads/`（nginx 直出）；V3 切 OSS 只换实现不动调用方 | C（Redis 临时）弃；抽象层为 D3 定案的一部分，非可选 |
| D4 | 图片处理 | **原图存 + sharp 预生成缩略图**（`<name>.thumb.webp`，最长边 ≤400、quality 78，`upload.ts` put 内同步生成；失败退回原图 url）；渲染仍 `next/image` | 2026-12-18 落地：`thumbUrl` 贯通 types→action→DAL（`vblog_post_image.thumb_url`），smoke S13 验证（800×600 PNG → thumb 文件 >0 字节） |
| D5 | 计数策略 | **冗余列**（`repost_count` / `comment_count` / `like_count`）+ 写时 `UPDATE ... +1/-1` | 避免每次 `COUNT(*)`；删除/取关时 `-1`；最终一致可接受 |
| D6 | 评论层级 | **一级评论**（无楼中楼回复） | MVP 简化；回复 = `reply_to_comment_id` 可 NULL（预留）；楼中楼 V3 |
| D7 | 转发模型 | **同表自引用 `repost_of_id`**（`vblog_post.repost_of_id` → 原博 id；转发行自带 `content` = 转评语，必填；`repost_count` 冗余计数）；feed 中转发显示为「转发了 @xxx：原文卡片」 | D19（第五轮拍板）：原「独立行 repost 表」方案废弃（§4.2 schema 即定案）；同表自引用省去 join，转发列表 = `idx_post_repost_of` |
| D8 | @提及解析 | **存储时解析**：发布/评论时正则扫 `@username` → 存 `vblog_mention` 表（`post_id`, `user_id`）；渲染时高亮 | 不在渲染时 LIKE；vblog_mention 表兼做 V3 通知源 |
| D9 | 话题解析 | **存储时解析**：正则扫 `#词#` → 存 `vblog_topic` 表（`name`, `slug`）+ `vblog_post_topic` 关联表 | 话题页 = `WHERE slug = ?` 聚合；无主持人/打榜 |
| D10 | 可见性 | **`visibility` 列**：`public`（默认）/ `private`（仅自己）；feed/列表查询 `WHERE visibility='public' OR user_id = me`（**关注关系不拓宽可见性**，2026-12-18 统一：getFeed 移除 follow UNION） | 「仅粉丝可见」V3（需 join follow，未启用） |
| D11 | 关注模型 | **`vblog_user_follow` 表**（`follower_id` / `followee_id`，UNIQUE 复合）+ **新建 `vblog_user_follow_stat` 计数表**（`user_id` PK / `follow_count` / `follower_count`）；原则：vblog 相关一律新表，不动 user_info 四表 | ✅ Q2 定案（用户拍板：新表，不动原 user 部分） |
| D12 | Feed 缓存 | **MVP 无 Redis feed 缓存**；直查 MySQL（索引 `(user_id, created_at DESC)`）；V3 量大再加 Redis sorted set | 万级用户单表查询足够；避免双写一致性复杂度 |
| D13 | 删除策略 | **软删除**（`deleted_at` datetime(3) NULL）；列表查询 `WHERE deleted_at IS NULL`；保留 FK 链 | 硬删除级联清理复杂（评论/点赞/转发引用）；软删 + 定期清理 |
| D14 | 路由前缀 | **`/weibo`**（首页 feed）/ `/weibo/<id>`（详情）/ `/u/<vblogId>`（个人主页；D24）/ `/u/<vblogId>/follow`（关注列表）/ `/u/<vblogId>/follower`（粉丝列表）/ `/topic/<slug>`（话题页） | `@` 提及链接 = `/u/<vblogId>`（href）；`#` 话题链接 = `/topic/<slug>` |
| D15 | 登录守卫 | **`proxy.ts`**（user_system U3 余量）matcher：`/weibo/:path+`、`/u/:vblogId/follow`、`/u/:vblogId/follower`；未登录 → `/login?next=` | ✅ 已落地（2026-12-18）。**`/weibo` 根路径不拦**（feed 匿名可读，V2.5c）；`/weibo/<id>` 拦截。`:path+` 而非 `:path*`（后者连根路径一起匹配）。个人主页公开可看；发布/互动需登录 |
| D16 | 表名前缀 | **vblog 子系统全部新表以 `vblog_` 前缀**（9 表：`vblog_post` / `vblog_comment` / `vblog_post_like` / `vblog_user_follow` / `vblog_user_follow_stat` / `vblog_post_image` / `vblog_mention` / `vblog_topic` / `vblog_post_topic`）；user 系统四表（`auth_credential` / `user_info` / `user_login_log` / `user_logout_log`）不动 | ✅ 用户拍板（2026-12-10 第三轮）；与 D11「vblog 一律新表」同族原则 |
| D17 | 存储选型 | **MySQL**（vs MongoDB）：九表中七表为行式 + 强 FK；feed = JOIN + 子查询 + 游标分页；计数 = ACID 事务；已有 MySQL 栈（drizzle/迁移/时间约定）。MongoDB 分片优势在万级规模用不到 | ✅ 用户拍板（第四轮）；六维对比见 info/vblog系统问题讨论.pdf §03 |
| D18 | 站点集成 | **Q6–Q9 全拍板**：Q6 `/u/<username>` 归 vblog（user_system 贡献 user_info）；Q7 Nav links 加「微博」+ UserMenu 加「我的主页」；Q8 Nav 提升到 `layout.tsx`（RootNav，删 page.tsx HomeNav）；Q9 独立子产品 + 复用站点视觉系统（abyss/gold/line/rounded-2xl） | ✅ 用户拍板（第四轮）；详见 info/vblog系统问题讨论.pdf §05–06 |
| D19 | U3/U4 余量时序 | **V0–V2 先行，V3 前补 U3/U4**（proxy.ts 守卫 + UserProvider）；V0–V2 不依赖 proxy（feed 页读会话走 HomeNav Suspense 模式，`getSessionUserId()` 内联） | ✅ 用户拍板（第五轮）；U3/U4 = user_system.md 余量，非 vblog 阻塞 |
| D20 | 开工顺序 | **V0（数据层）先行，不碰 UI**；Q8 Nav 提升 layout 随 V1（feed 页依赖 RootNav）；U3/U4 随 V3 | ✅ 用户拍板（第五轮）；依赖链 V0 → {V1, V2} → V3 → V4 不变 |

### 3.1 待拍板（Q#）— ✅ 2026-12-10 已全部拍板

| # | 问题 | 拍板结果 | 状态 |
|---|---|---|---|
| Q1 | 图片存储方案 | **A = 本地磁盘起步**，抽象层适配 A/B 双方案（后续可升级 OSS） | ✅ 已拍板 |
| Q2 | 关注计数存放 | **新建计数表**（`vblog_user_follow_stat`）；原则：vblog 相关一律新表，不动 user_info 四表 | ✅ 已拍板 |
| Q3 | 微博字数上限 | **200 字 / 4 图**（测试阶段精简；上限集中为常量，后续放开） | ✅ 已拍板 |
| Q4 | 话题词长度 / 格式 | `#词#`（4–32 字，同微博规则）；URL slug = encodeURIComponent | ✅ 按推荐 |
| Q5 | Feed 页首屏条数 | **20 条**（每页 20；改页大小 = 改一处常量） | ✅ 已拍板 |

> **讨论状态**：Q1–Q9 + D1–D20 全定；第五轮拍板 D7 改述（repost_of_id 同表自引用）+ D19/D20（U3/U4 时序 + 开工顺序）→ **可进 V0**（2026-12-10）。

---

## 四、数据模型（9 表：7 主表 + 2 关联表）

### 4.1 表清单

| 表 | 用途 | FK |
|---|---|---|
| `vblog_post` | 微博主表（原创 + 转发） | `user_id` → `user_info.id` |
| `vblog_post_image` | 微博配图（1–4 张，测试期上限） | `post_id` → `post.id` |
| `vblog_comment` | 评论（一级） | `post_id` → `post.id`；`user_id` → `user_info.id` |
| `vblog_post_like` | 点赞（UNIQUE `post_id` + `user_id`） | `post_id` / `user_id` |
| `vblog_user_follow` | 关注关系（UNIQUE `follower_id` + `followee_id`） | `follower_id` / `followee_id` → `user_info.id` |
| `vblog_user_follow_stat` | 关注计数（`user_id` PK / `follow_count` / `follower_count`）— Q2：新表，不动 user_info | `user_id` → `user_info.id`（1:1） |
| `vblog_mention` | @提及解析 | `post_id`（或 `comment_id`）；`user_id` |
| `vblog_topic` | 话题词表 | `slug` UNIQUE |
| `vblog_post_topic` | 微博-话题关联（N:M） | `post_id` / `topic_id` |

### 4.2 `vblog_post` 表（核心）

```
id            int unsigned PK autoincrement
user_id       int unsigned NOT NULL         -- FK → user_info.id CASCADE
content       text NOT NULL                 -- ≤200 字（应用层校验；上限常量 POST_MAX_CHARS，测试期值，后续放开）
visibility    varchar(16) DEFAULT 'public'  -- 'public' | 'private'
repost_of_id  int unsigned NULL             -- FK → vblog_post.id（转发指向原博；原创为 NULL）
repost_count  int unsigned DEFAULT 0        -- 冗余计数（转发数）
comment_count int unsigned DEFAULT 0        -- 冗余计数（评论数）
like_count    int unsigned DEFAULT 0        -- 冗余计数（点赞数）
image_count   tinyint unsigned DEFAULT 0    -- 0–4（测试期上限；快速判断有无图，避免 join）
deleted_at    datetime(3) NULL              -- 软删除
created_at    datetime(3) DEFAULT CURRENT_TIMESTAMP(3)
updated_at    datetime(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)

INDEX idx_post_user_created (user_id, created_at DESC)   -- 个人主页 / feed
INDEX idx_post_created (created_at DESC)                  -- 全局 feed（热门/最新）
INDEX idx_post_repost_of (repost_of_id)                   -- 转发列表
```

### 4.3 `vblog_comment` 表

```
id            int unsigned PK autoincrement
post_id       int unsigned NOT NULL         -- FK → vblog_post.id CASCADE
user_id       int unsigned NOT NULL         -- FK → user_info.id CASCADE
content       varchar(1000) NOT NULL        -- ≤1000 字
reply_to_id   int unsigned NULL             -- FK → vblog_comment.id（楼中楼预留，MVP NULL）
like_count    int unsigned DEFAULT 0
deleted_at    datetime(3) NULL
created_at    datetime(3) DEFAULT CURRENT_TIMESTAMP(3)

INDEX idx_comment_post_created (post_id, created_at DESC)
INDEX idx_comment_user (user_id, created_at DESC)
```

### 4.4 `vblog_post_like` 表

```
id         int unsigned PK autoincrement
post_id    int unsigned NOT NULL            -- FK → vblog_post.id CASCADE
user_id    int unsigned NOT NULL            -- FK → user_info.id CASCADE
created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3)

UNIQUE uk_like (post_id, user_id)           -- 去重
INDEX idx_like_user (user_id, created_at DESC)  -- 「我赞过的」
```

### 4.5 `vblog_user_follow` 表

```
id          int unsigned PK autoincrement
follower_id int unsigned NOT NULL           -- FK → user_info.id CASCADE
followee_id int unsigned NOT NULL           -- FK → user_info.id CASCADE
created_at  datetime(3) DEFAULT CURRENT_TIMESTAMP(3)

UNIQUE uk_follow (follower_id, followee_id)
INDEX idx_follow_followee (followee_id, created_at DESC)  -- 粉丝列表
INDEX idx_follow_follower (follower_id, created_at DESC)  -- 关注列表
```

### 4.5b `vblog_user_follow_stat` 表（Q2：关注计数新表，不动 user_info）

```
user_id       int unsigned PK              -- FK → user_info.id CASCADE（1:1）
follow_count  int unsigned DEFAULT 0       -- 关注数（我关注的人）
follower_count int unsigned DEFAULT 0      -- 粉丝数（关注我的人）
updated_at    datetime(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
```

- 写入时机：`toggleFollow` 事务内 `INSERT ... ON DUPLICATE KEY UPDATE follow_count = follow_count ± 1`（关注方）/ `follower_count ± 1`（被关注方）；行缺失时 `INSERT` 建行（首关即建）。
- 读取时机：个人主页 / UserProfileCard 直读本表（替代 `COUNT(*)`）。
- 原则（Q2）：**vblog 相关计数/状态一律新表；`user_info` / `auth_credential` / 两日志表零改动**。post 级计数（repost/comment/like_count）仍在 `vblog_post` 表冗余列（D5），不混入本表。

### 4.6 `vblog_post_image` 表

```
id         int unsigned PK autoincrement
post_id    int unsigned NOT NULL            -- FK → vblog_post.id CASCADE
url        varchar(512) NOT NULL            -- 图片 URL（本地路径或 OSS URL）
thumb_url  varchar(512) NULL                -- 缩略图 URL（可选，MVP = url）
sort_order tinyint unsigned DEFAULT 0       -- 0–3（测试期 4 图上限）
width      int unsigned NULL                -- 原图宽（可选）
height     int unsigned NULL                -- 原图高（可选）

INDEX idx_image_post (post_id, sort_order)
```

### 4.7 `vblog_mention` 表

```
id         int unsigned PK autoincrement
post_id    int unsigned NULL                -- FK → vblog_post.id CASCADE（评论提及时 NULL）
comment_id int unsigned NULL                -- FK → vblog_comment.id CASCADE（MVP 可选）
user_id    int unsigned NOT NULL            -- FK → user_info.id CASCADE（被提及者）
created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3)

INDEX idx_mention_user (user_id, created_at DESC)  -- 「我的提及」（V3 通知）
INDEX idx_mention_post (post_id)
```

### 4.8 `vblog_topic` + `vblog_post_topic`

```
vblog_topic:
id         int unsigned PK autoincrement
name       varchar(64) NOT NULL UNIQUE   -- '#词'（含两侧 #）
slug       varchar(128) NOT NULL UNIQUE  -- encodeURIComponent(name)
post_count int unsigned DEFAULT 0        -- 冗余计数
created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3)

post_vblog_topic:
post_id    int unsigned NOT NULL         -- FK → vblog_post.id CASCADE
topic_id   int unsigned NOT NULL         -- FK → vblog_topic.id CASCADE
created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3)

UNIQUE uk_post_topic (post_id, topic_id)
INDEX idx_pt_topic (topic_id, created_at DESC)
```

### 4.9 类型导出（`schema.ts` 追加）

```ts
export const POST_VISIBILITIES = ["public", "private"] as const;
export type PostVisibility = (typeof POST_VISIBILITIES)[number];

export type DbPost = typeof vblogPost.$inferSelect;
export type NewDbPost = typeof vblogPost.$inferInsert;
// ... vblogComment / vblogPostLike / vblogUserFollow / vblogUserFollowStat / vblogPostImage / vblogMention / vblogTopic / vblogPostTopic（9 表）
```

---

## 五、目录与接口草拟

### 5.1 文件树（新增）

```
src/
├── lib/
│   ├── db/
│   │   └── schema.ts              ← 追加 9 表（vblog_post/vblog_comment/vblog_post_like/vblog_user_follow/vblog_user_follow_stat/vblog_post_image/vblog_mention/vblog_topic/vblog_post_topic）
│   ├── weibo/
│   │   ├── dal.ts                 ← "use server" DAL：getFeed / getPost / createPost / deletePost / toggleLike / createComment / repost / toggleFollow / getUserProfile / getTopicPosts
│   │   ├── feed.ts                ← feed 查询构建器（读扩散聚合：关注列表 UNION 自身）
│   │   ├── parse.ts               ← @提及 / #话题 正则解析 + vblog_mention/vblog_topic 落库
│   │   ├── constants.ts           ← 上限常量单源：POST_MAX_CHARS=200 / POST_MAX_IMAGES=4 / FEED_PAGE_SIZE=20 / TOPIC_LEN=4–32（Q3/Q5：测试期值，放开 = 改此文件）
│   │   └── upload.ts              ← 图片上传抽象层（Q1=A）：接口 put(key,file)→url / remove(key)；MVP 实现 = 本地磁盘，V3 换 OSS 实现
├── app/
│   ├── weibo/
│   │   ├── page.tsx               ← /weibo — feed 首页（◐ PPR；Suspense 内读会话）
│   │   ├── [id]/
│   │   │   └── page.tsx           ← /weibo/<id> — 微博详情（正文 + 评论 + 互动）
│   │   ├── actions.ts             ← "use server"：createPostAction / deletePostAction / toggleLikeAction / createCommentAction / repostAction / toggleFollowAction
│   │   └── components/
│   │       ├── FeedList.tsx       ← client：无限滚动（IntersectionObserver + Server Action loadMore）
│   │       ├── PostCard.tsx       ← 单条微博卡片（正文/图/互动栏）
│   │       ├── Composer.tsx       ← client：发布器（文字 + 图片上传 + 可见性）
│   │       ├── CommentList.tsx    ← client：评论列表 + 评论输入框
│   │       └── ActionBar.tsx      ← client：转/评/赞按钮（optimistic UI）
│   ├── u/
│   │   └── [username]/
│   │       ├── page.tsx           ← /u/<username> — 个人主页（公开；微博列表）
│   │       ├── follow/
│   │       │   └── page.tsx       ← /u/<username>/follow — 关注列表（登录守卫）
│   │       └── follower/
│   │           └── page.tsx       ← /u/<username>/follower — 粉丝列表（登录守卫）
│   ├── topic/
│   │   └── [slug]/
│   │       └── page.tsx           ← /topic/<slug> — 话题聚合页
│   └── search/
│       └── page.tsx               ← /search?q= — LIKE 模糊搜（微博内容 + 用户名）
├── components/
│   ├── PostCard.tsx               ← （共享；或 weibo/components）
│   └── UserProfileCard.tsx        ← 个人主页头部卡（头像/用户名/简介/计数/关注按钮）
└── proxy.ts                       ← （user_system U3 余量；matcher 加 /weibo/*）
```

### 5.2 DAL 签名草拟（`src/lib/weibo/dal.ts`）

```ts
"use server";

// ── Feed ──
export async function getFeed(opts: {
  userId: number;               // 当前用户（读会话）
  cursor?: number;              // 游标（lastSeenPostId）
  limit?: number;               // 默认 20
}): Promise<{ posts: FeedPost[]; nextCursor: number | null }>

// ── 单条 ──
export async function getPost(id: number): Promise<FeedPost | null>

// ── 发布 ──
export async function createPost(p: {
  userId: number;
  content: string;
  visibility: PostVisibility;
  images?: string[];            // URL 列表（先 upload 后传 URL）
}): Promise<{ ok: true; id: number } | { ok: false; message: string }>

export async function deletePost(postId: number, userId: number): Promise<{ ok: boolean }>

// ── 互动 ──
export async function toggleLike(postId: number, userId: number): Promise<{ ok: boolean; liked: boolean; count: number }>
export async function createComment(postId: number, userId: number, content: string): Promise<{ ok: true; id: number } | { ok: false; message: string }>
export async function repost(postId: number, userId: number, content: string): Promise<{ ok: true; id: number } | { ok: false; message: string }>

// ── 关注 ──
export async function toggleFollow(followerId: number, followeeId: number): Promise<{ ok: boolean; following: boolean }>

// ── 个人主页 ──
export async function getUserProfile(username: string, viewerId?: number): Promise<{
  user: ProfileUser;
  isFollowing: boolean;
  stats: { postCount: number; followCount: number; followerCount: number };
} | null>

// ── 话题 ──
export async function getTopicPosts(slug: string, cursor?: number, limit?: number): Promise<{ posts: FeedPost[]; nextCursor: number | null }>
```

### 5.3 FeedPost 类型（查询结果扁平化）

```ts
interface FeedPost {
  id: number;
  userId: number;
  username: string;
  avatar?: string | null;
  content: string;
  visibility: PostVisibility;
  images: { url: string; thumbUrl: string | null }[];
  repostOf?: { id: number; username: string; content: string } | null;  // 转发原博摘要
  topics: { name: string; slug: string }[];
  mentions: { username: string }[];
  counts: { repost: number; comment: number; like: number };
  likedByMe: boolean;
  repostedByMe: boolean;
  commentedByMe: boolean;
  createdAt: string;            // fmtCst 格式化后（"2026-12-10 14:30"）
  isDeleted: boolean;
}
```

### 5.4 Server Actions（`src/app/weibo/actions.ts`）

```ts
"use server";

export async function createPostAction(formData: FormData): Promise<ActionResult>
export async function deletePostAction(postId: number): Promise<ActionResult>
export async function toggleLikeAction(postId: number): Promise<{ liked: boolean; count: number }>
export async function createCommentAction(postId: number, content: string): Promise<ActionResult>
export async function repostAction(postId: number, content: string): Promise<ActionResult>
export async function toggleFollowAction(userId: number): Promise<{ following: boolean }>
export async function loadMoreFeedAction(cursor: number): Promise<{ posts: FeedPost[]; nextCursor: number | null }>
```

每个 action 内：`getSessionUserId()` → `userId` → 调 DAL → `revalidatePath("/weibo")`（或对应路径）。

### 5.5 图片上传（`src/lib/weibo/upload.ts`）

Q1 方案 A（本地磁盘）草拟：

```ts
export async function uploadImage(file: File): Promise<{ url: string }> {
  // 1. 校验：type（jpeg/png/webp/gif）、size ≤5MB
  // 2. 存 public/uploads/<yyyymm>/<randomBytes(8).hex>.<ext>
  // 3. 返回 /uploads/<yyyymm>/<name>.<ext>
  // 4. next/image 渲染（本地路径，无需 remotePatterns）
}
```

Q1 方案 B（OSS）草拟：`ali-oss` SDK + STS 临时凭证（前端直传）或后端代理上传。

> **⚠️ 生产配图服务坑（2026-12-10 实测）**：`next start` 启动时扫描 `public/` 建静态路由表，**运行期新增文件不生效（404）直到重启**；`next dev` 热监听无此问题。即时修 = 重启进程；根治 = **nginx 直出 `/uploads`**（`location ^~ /uploads/ { alias …/public/uploads/; }`，D3「nginx 直出」本意），与 Next 重启解耦。详见 `scripts/deploy/2026-12-10/README.md`。

#### 5.5.1 生产配图排查全记录（2026-12-10，三个坑连环）

微博配图上线 prod（aion2.30cm.tech，nginx/1.24 Ubuntu + next start）后连环踩三坑，逐一排查定案：

**坑 ①：图写进去、路径对，但 `/uploads/...` 404**
- 根因：`next start` **启动那一刻**扫描 `public/` 建静态路由表；运行期新增文件不在表里 → 404（prerendered not-found 页，`x-nextjs-prerender: HIT`）。dev（`next dev`）热监听 `public/` 故无此问题。
- 实测坐实：boot 前存在的图 → 200；boot 后新写的图 → 404（删前也 404）。
- 修：即时 = 重启进程；根治 = **nginx 直出 `/uploads`**（`location ^~ /uploads/ { alias …/public/uploads/; }`，两边尾斜杠都要有），与 Next 重启解耦。

**坑 ②：nginx 直出配好后 `/uploads/...` 403 Forbidden**
- 根因：nginx worker（`www-data`）以 **other** 身份读文件，需路径**每一级父目录都有 `o+x`**（execute/traverse = 能穿过，非列表）+ 文件 `o+r`。`namei -l <file>` 逐级摆 owner/mode，找 other 位缺 `x` 的那级。
- 实测断点：`/root`（`drwx------` 0700，other 全空）→ `www-data` 穿不过。
- 修：`chmod o+x /root`（owner/root 跑，**不用切用户**；`www-data` 只管读不管改；只补 `x` 不补 `r`，保持能穿不能列）。验证 `sudo -u www-data cat <file> > /dev/null && echo READABLE`。

**坑 ③：「有的图行有的不行」（未超 3M）**
- 根因：上传链**三道尺寸关**，最紧的一道是瓶颈——
  | 关 | 值 | 位置 |
  |---|---|---|
  | ① 单图上限 | 5MB | `constants.ts` `IMAGE_MAX_BYTES` |
  | ② base64 膨胀 | ×4/3 | dataURL 编码（5MB 图 → 6.67MB body） |
  | ③ Server Action body | ~~3MB~~ → **8MB** | `next.config.ts` `serverActions.bodySizeLimit` |
  | ④ nginx client_max_body_size | ~~默认 1m~~ → **30m** | nginx（proxy） |
- 旧值 ③=3MB → 能过的单图原始尺寸 = `3MB ÷ (4/3)` = **2.25MB**；2.25–5MB 的图被拒 = 「有的行有的不行」。④ 默认 1m 另卡一道（**413 Request Entity Too Large**，nginx 错误页非 Next）。
- 修：③ `bodySizeLimit: "8MB"`（**需 rebuild + restart**，next.config 构建期读）；④ nginx `server` 块 `client_max_body_size 30m`（≥ 4 图全载 body 4×6.67=26.7MB + 余量）+ `nginx -s reload`。
- 诊断口诀：nginx 413 错误页 = ④；action `{ok:false}`/「图片格式或大小不合法」= ③ 或 MIME；Composer 添加无反应 = ①（>5MB 本地滤）。

**最终状态**：①(5MB) ≤ ②(6.67MB body) ≤ ③(8MB) ≤ ④(30m)，全链通；3MB 图可传、`/uploads/...` 200。提交链 `be1fdcc`（next.config + deploy README）。

---

## 六、页面与交互设计

### 6.1 `/weibo` — feed 首页（◐ PPR）

```
┌─ App Shell（静态）─────────────────────────────┐
│ Nav（HomeNav Suspense 槽，同首页模式）            │
│ ┌─ Composer（仅登录态显示）─────────────────┐    │
│ │ [头像] [文本框 placeholder="有什么新鲜事？"]  │    │
│ │ [图片按钮] [可见性▾] [发布]                │    │
│ └───────────────────────────────────────┘    │
│ <Suspense fallback={<FeedSkeleton/>}>          │
│   <FeedList/>                                  │
│     └─ PostCard × N（无限滚动，loadMoreAction）  │
│ </Suspense>                                    │
└───────────────────────────────────────────────┘
```

- **Composer**：`"use client"`；textarea auto-grow；图片 `<input type=file multiple>` + 预览网格（9 宫格）；可见性下拉（公开/仅自己）；发布 → `createPostAction` → `router.refresh()` 或 optimistic prepend。
- **FeedList**：`"use client"`；首屏 = Server Component 内 `getFeed()` 预取；`IntersectionObserver` 触底 → `loadMoreFeedAction(cursor)` → append。
- **PostCard**：头像 + 用户名 + 时间（`fmtCst`，<24h 显示相对时间）+ 正文（@提及金色链接、#话题金色链接）+ 图片网格（1 图满宽、2–3 图三等分、4 图 2×2）+ 转发卡片（若 repost）+ ActionBar（转发/评论/点赞，数字即时更新）。

### 6.2 `/weibo/<id>` — 微博详情

```
PostCard（大版：正文全展开、图片可点击放大）
├─ ActionBar（转发/评论/点赞，大号）
├─ 转发链（若为转发：原博卡片可展开）
├─ CommentList
│   ├─ CommentInput（登录态；≤1000 字）
│   └─ CommentItem × N（头像/用户名/时间/正文/点赞）
└─ 评论分页（游标，每页 20）
```

### 6.3 `/u/<username>` — 个人主页（公开）

```
UserProfileCard
├─ 头像（96px 圆）+ 用户名 + 简介（user_info.extra.bio）
├─ 计数行：微博 N · 关注 N · 粉丝 N（链接 → follow/follower 页）
├─ [关注 / 已关注] 按钮（登录态；toggleFollowAction）
└─ Tab：微博 | 图片（可选 V3）
   └─ PostCard 列表（该用户微博，游标分页）
```

### 6.4 `/u/<username>/follow` & `/follower` — 关注/粉丝列表（登录守卫）

```
列表行：头像 + 用户名 + 简介摘要 + [关注/互相关注] 按钮
游标分页（每页 20）
```

### 6.5 `/topic/<slug>` — 话题页

```
话题头：#话题词# + N 条微博
PostCard 列表（含该话题的所有公开微博，游标分页）
```

### 6.6 `/search?q=` — 搜索页（MVP LIKE）

```
Tab：微博 | 用户
微博：content LIKE '%q%'（AND visibility='public' OR user=me），游标分页
用户：username LIKE '%q%'，游标分页
```

### 6.7 设计语言（沿用站内）

- **卡片**：`rounded-2xl border border-line bg-surface`（同首页区块卡）
- **按钮**：金色主按钮（`bg-gold text-abyss`）；次按钮（`border-gold/40 text-gold-soft`）
- **链接**：金色下划线扫入（`after:scale-x` hover）
- **头像**：统一 `components/weibo/Avatar.tsx`（`rounded-full border border-gold/50 bg-gold/15` 圆徽）：有 `extra.avatar` → `<img>` 渲染（`object-cover`，lazy）；无 → 首字母圆徽兜底。**头像存储 = 静态文件 URL**（`/uploads/avatars/<id>.webp`，sharp ≤128px WebP，约 3KB；`src/lib/avatar.ts` `resolveAvatar()` 读侧归一 + `saveAvatarFromDataUrl()` 写侧转码；旧 dataURL 懒转换 + `scripts/backfill-avatars.ts` 批量回填）——避免 dataURL 在 Feed 每条帖子/评论/转发里重复内联（曾致 `/weibo` HTML 9.6MB，现 134KB）。Feed 卡片 / 详情页 / 评论 / 评论预览 / 个人主页卡 / 关注·粉丝列表 / 搜索结果用户行均用此组件；乐观评论头像由 `viewerAvatar`（`resolveAvatar(viewerRow.id, extraAvatar(...))`）逐层透传（WeiboBoard → FeedList → PostCard → PostCardFooter → ActionBar）。
- **时间**：`text-ink-faint text-xs`（`fmtCst`）
- **@提及 / #话题**：`text-gold-soft hover:underline`
- **无限滚动**：`IntersectionObserver` + `SmartImage` 骨架屏占位
- **Reveal**：PostCard 入 `Reveal`（滚动显现，同首页）

---

## 七、Feed 查询设计（读扩散）

### 7.1 Feed SQL 草拟

```sql
-- 关注列表（子查询）+ 自身微博，UNION ALL，按 created_at DESC 取前 N
SELECT p.* FROM vblog_post p
WHERE (
  p.user_id = :me
  OR p.user_id IN (SELECT followee_id FROM vblog_user_follow WHERE follower_id = :me)
)
AND p.visibility = 'public'
AND p.deleted_at IS NULL
AND (:cursor IS NULL OR p.id < :cursor)
ORDER BY p.id DESC
LIMIT :limit;
```

- **索引**：`idx_post_user_created (user_id, created_at DESC)` 覆盖 `user_id IN (...)` + `ORDER BY id DESC`（id 单调 ≈ created_at 单调）。
- **关注列表上限**：MySQL `IN` 子查询无硬上限；若关注 >1000 人，可拆为临时表或 JOIN（V4）。
- **优化**：`EXISTS` 替代 `IN`（MySQL 8 optimizer 通常等价）；或先取关注列表（Redis SET `follow:{userId}`）再 `IN (:followIds)`。

### 7.2 「我的微博」vs「首页 feed」

- **首页 feed**（`/weibo`）= 上述 UNION 查询（关注 + 自己）。
- **个人主页**（`/u/<username>`）= `WHERE user_id = :targetId AND visibility='public'`。
- **我赞过的**（V3）= `JOIN vblog_post_like ON post_id WHERE user_id = :me`。

### 7.3 互动状态批量查询

PostCard 需 `likedByMe` / `repostedByMe` / `commentedByMe`：

```sql
-- 一次查当前页所有 vblog_post 的我的状态
SELECT post_id, 'like' AS kind FROM vblog_post_like WHERE user_id = :me AND post_id IN (:ids)
UNION ALL
SELECT repost_of_id, 'repost' FROM vblog_post WHERE user_id = :me AND repost_of_id IN (:ids)
UNION ALL
SELECT post_id, 'comment' FROM vblog_comment WHERE user_id = :me AND post_id IN (:ids) AND deleted_at IS NULL;
```

单页 ≤20 条 → `IN` 列表 ≤20，无性能问题。

---

## 八、分阶段（V0 → V4）

| 阶段 | 任务 | 交付物 | 验收 |
|---|---|---|---|
| **V0 数据层** | `schema.ts` 追加 9 表（vblog_ 前缀）；`drizzle-kit generate`；迁移执行；`lib/weibo/dal.ts` 骨架（getFeed / getPost / getUserProfile） | 9 表就绪 + DAL 查询可跑 | tsc / lint / build 绿；smoke 扩展（S7：feed 查询 + 游标分页 + 互动状态） |
| **V1 发布 + feed** | `Composer`（文字 + 图片上传 Q1）；`createPostAction`；`parse.ts`（@/# 解析）；`/weibo` 页（FeedList + PostCard，◐ PPR） | 发布 → feed 可见全链 | 浏览器全流程：发文字微博 → feed 出现 → 刷新持久；390/1440 vision；console `[weibo]` payload/result |
| **V2 互动** | `toggleLikeAction` / `createCommentAction` / `repostAction`；`ActionBar`（optimistic）；`CommentList`；`/weibo/<id>` 详情页 | 转评赞闭环 + 详情页 | 点赞 toggle 计数即时；评论出现在详情页；转发显示原博卡片；390/1440 vision |
| **V3 关注 + 个人主页** ✅ | `toggleFollowAction`；`/u/<vblogId>` 页（D24）；`/u/<vblogId>/follow` & `/follower`；`UserProfileCard`；DAL `toggleFollow`/`getFollowList`/`getFollowerList`/`getUserProfile` 完整版 | 关注闭环 + 主页 | 关注 → feed 出现其微博；粉丝列表正确；主页计数准确；登录守卫（页级「登录后可见」，proxy.ts U3 余量） |
| **V4 话题 + 搜索 + 打磨** ◐ | `vblog_topic`/`vblog_post_topic`；`/topic/<slug>`（**已建，随 V3**）；`/search?q=`（LIKE，**✓ 77b3bdf，生产已部署**；V4.1 instant=false 首访修复）；`deletePostAction`（软删，**✓ 77b3bdf，生产已部署**）；视觉/a11y 收尾（待） | V0–V4 收口 | lint/tsc/build；390/360/1440；`docs/` 截图基线；smoke 全绿（107✓） |

> 依赖链：V0 → {V1, V2} → V3 → V4。每阶段收口提交。实施中如需细化，用小写字母编号（V1a、V1b…）。

### 8.1 阶段验收门（通用）

- `npm run lint`（0 error 0 warning）
- `npx tsc --noEmit`（0 错）
- `npm run build`（绿；`/weibo` = ◐ PPR）
- `npm run smoke`（S7 扩展：feed / 互动 / 关注 / 话题查询回读）
- 浏览器全流程（登录态；390 + 1440 双视口截图 vision 复核）
- console `[weibo]` payload/result 输出（规则 6）

### 8.2 V0 交付记录（2026-12-10）

- **9 表**（`schema.ts` vblog_ 前缀）：vblog_post（19 列含 visibility/like_count/repost_count/comment_count）/ vblog_post_image / vblog_post_like（自增 PK）/ vblog_comment（自增 PK）/ vblog_post_topic（UNIQUE post+topic，无自增 id）/ vblog_mention（UNIQUE post+mentioned）/ vblog_user_follow（自增 PK）/ vblog_user_follow_stat（`follow_count`/`follower_count`，PK=follower_id）/ vblog_topic（UNIQUE slug）。FK `ON DELETE CASCADE`；软删 `deleted_at`；`visibility` varchar(8)（`public`/`private`，V1/V3 才用）。
- **`lib/weibo/dal.ts`**：`getFeed`（关注 UNION 自身，Q2 游标 id DESC，S2/S3 过滤，hydrate：计数 + likedByMe/repostedByMe/commentedByMe）/ `getPost`（单条 + viewer 互动状态）/ `getUserProfile`（骨架，V3）。写路径 V1/V2。
- **smoke S7**（48 ✓）：插 4 主博（3 可见 + 1 软删）→ getFeed 首屏软删过滤/id DESC → nextCursor（= 最旧可见行 id）→ 游标翻页空 → getPost 回读/软删不可见/私有过滤 → likedByMe（点赞后回读 true，计数不动 = my-interaction 分离）→ FK 级联清零。
- 坑位：①`$returningId` 顺序按插入序，但 getFeed rows DESC → nextCursor = s7Visible[0]（最旧可见）非 [2]；②"use server" 文件只能导出 async 函数（值导出/再导出会违规，常量改内联）；③S2 可见性过滤测试后记得还原 visibility（否则后续 feed 断言丢行）。
- lint/tsc/build/smoke 全绿。

### 8.3 V1 交付记录（2026-12-10）

- **`lib/weibo/constants.ts`**：常量单源（POST_MAX_CHARS=200 / POST_MAX_IMAGES=4 / FEED_PAGE_SIZE=20 / TOPIC_LEN 4–32 / IMAGE_TYPES+EXT / IMAGE_MAX_BYTES=5MB / UPLOAD_ROOT=public/uploads）。
- **`lib/weibo/parse.ts`**：`parseContent`（@提及 USERNAME_RE 中文/字母/数字/_/-；#话题 4–32 字，`#{词}#`）+ `topicName`/`topicSlug`（encodeURIComponent）。坑：字符串内 `\p{L}` 需双反斜杠（`"[\\p{L}..."`）——单被 JS 串吞成 `[p{L}]` 字符类，@提及全空。
- **`lib/weibo/upload.ts`**：Q1=A 本地磁盘（put/remove；key=`<yyyymm>/<random>.<ext>`；MIME/size 白名单兜底）；V3 换 OSS 只动本文件。
- **`dal.ts` createPost**：正文校验（≤200/≤4 图）→ insert → vblog_post_image（sort_order）→ parseContent → vblog_mention（username→user_info.id，查不到跳过）→ vblog_topic UNIQUE upsert（post_count+1）+ vblog_post_topic。hydrate 补全：username/avatar（extra.avatar）/images/topics/mentions。
- **smoke S8**（56 ✓）：createPost（@提及+#话题）→ getPost topics/mentions/username 回读 → vblog_topic post_count=1 → vblog_mention 回读 → 超限拒（201 字）→ FK 级联清零。
- lint/tsc/build/smoke 全绿（56 ✓ / 0 ✗）。

#### V1b UI 层（同日，发布 + feed 全链）

- **`actions/weibo.ts`（"use server"）**：createPostAction — session 复验（无 session → 拒「请先登录」）→ FormData（content ≤200 / images dataURL ≤4）→ dataURL→Buffer（MIME/size 兜底）→ upload.put → createPost → `updateTag("vblog-feed")`（read-your-own-writes，同响应重渲染）。bodySizeLimit=3MB（next.config experimental.serverActions；base64 ×1.37，2MB×1.37≈2.7MB > 默认 1MB）。
- **`/weibo` 页（App Shell + Suspense，R4/D19）**：壳静态；登录态槽（Nav）/Composer/feed 各 Suspense 流式。**坑**：cacheComponents 下 `export const dynamic="force-dynamic"` 与 `searchParams` 在壳层 await 均报错（blocking-prerender-runtime）→ searchParams 移入 Suspense 内 FeedSlot 消费；壳不阻塞。产出 ◐ PPR。
- **`components/weibo/`**：Composer（"use client"；textarea+实时计数、FileReader→dataURL、图片缩略可删、错误内联提示、console `[weibo]` payload/result；成功清空 + refresh）、FeedList（空态 + 「加载更多」?cursor=，V2 改无限滚动）、PostCard（Avatar 头像 + fmtCst + PostBody + PostImages + 底栏计数）、PostBody（@/# 金色高亮 `<a>`，S5）、PostImages（1 图 aspect-4/3、2–4 图网格；S5 URL 校验）。
- **Nav**：links 加「微博」/weibo（首页 href `#top`→`/#top` 修跨页锚点）。
- **验证（headless harness + 真浏览器语义）**：登录态（Redis mint session）→ Composer 出现；发布文字帖 → feed 即时可见（refresh）；配图链（canvas PNG → dataURL → put → DB → `/uploads/` 服务渲染）；DAL 侧 createPost/getFeed（id=34 链）；smoke 56 ✓；build ◐。
- **坑（harness）**：headless 后台标签 rAF 饥饿 → Suspense `$RC` 不跑（双 header/骨架不消失假象）；修 = `Page.enable` + `addScriptToEvaluateOnNewDocument`（rAF→setTimeout）+ reload，或手动 `$RV($RB)` 补完成。探针先建 shim 再导航。
- ▶ **V1b = 未提交，等用户指示**；V2（互动：评论/点赞/转发写路径）待。

#### V1c 可见性语义修正（同日，用户反馈：feed 全员可见 + 发帖选可见性）

- **问题（用户反馈）**：①发帖无「公开/仅自己看」选项，默认值不明；②feed 只有自己的帖可见——期望「别人（登录与否）都能看到 Feed，除非发帖时选『只能自己看』」。
- **根因**：`getFeed` 原为**关注流**（follow UNION self）——`vblog_user_follow` 零行 → 每个 viewer 只剩自己的帖；匿名 viewerId=0 → 空。`createPostAction` 硬编码 `visibility:"public"`（列早已存在，Q3「MVP 全 public，列先备」，现激活）。
- **修正（可见性 = 唯一门槛，feed = 全站 public 流；follow 留 V3）**：
  - `dal.getFeed`：`isNull(deletedAt)` + `(visibility='public' OR (userId=viewer AND visibility='private'))`（viewer>0；匿名只 public）+ 游标 `id<cursor`，id DESC。`userId?` 可选。
  - `dal.getPost`：同规则门（public OR own-private；viewerId ?? 0）。
  - `actions/weibo.ts`：`visibility` 从 FormData 读（raw==="private" ? private : public，默认 public）→ createPost。
  - `Composer.tsx`：可见性开关（默认 public；点击切换；globe/lock 内联图标；状态入 FormData + console payload）。
  - `PostCard.tsx`：private 帖显「仅自己」徽标（锁形小图标；仅作者可见该帖，故徽标只有作者看得到）。
- **验证**：smoke 59 ✓（全站流他用户可见 public / private 新建帖他用户不可见 / getPost 私有非作者 null）；lint/tsc/build 绿；浏览器端到端——登录态切「仅自己」发帖 → DB visibility=private + 徽标；匿名 session（viewer 0）feed 9 帖：见「可见性验证：公开帖 ✓」、不见「仅自己看 ✓」。

#### V2 互动（同日，分叉 `vblog-v2`）

- **范围**：转评赞闭环 + `/weibo/[id]` 详情页（§八 V2）。基线 = c17ab5b；分叉分支 `vblog-v2`，全部完成合并回 main。
- **`lib/weibo/types.ts`**（新文件）：DAL 类型迁出——「use server」文件只能导出 async 函数（TS71011），类型/常量全进 types.ts（FeedPost/FeedComment/PostRow/AuthorRow/UserProfile/各 Result/Input；`PostRow.visibility` = string，schema 列 varchar(16)，hydrate 收窄 PostVisibility）。
- **`dal.ts` V2 写路径**（全 async，TS71011）：
  - `createPost`：vblog_post + vblog_post_image + parseContent（mention username 解析落 vblog_mention，查不到跳过；topic UNIQUE upsert + post_count+1，D5）。
  - `createComment`：≤1000（COMMENT_MAX_CHARS）；主博不存在/软删 → false；comment_count+1（GREATEST 防负，S8）。
  - `toggleLike`：vblog_post_like toggle（uk_like 天然去重）；ER_DUP_ENTRY = 并发已赞（幂等不重复计）；like_count ±1 GREATEST；不存在主博 → ok:false。
  - `createRepost`：同表自引用行（repost_of_id=原博；content=转评语必填 ≤200；visibility=public）；原博 repost_count+1（D5/S8，GREATEST）。
  - `getComments`：软删过滤（S3）；游标 **id ASC**（正序阅读）；hydrate 作者。
  - `getReposts`：repost_of_id=id；游标 id DESC；返回 `RepostsResult{posts,nextCursor}`。
- **`hydratePosts`（共用）**：PostRow[] → FeedPost[]（作者批量 avatar=extra.avatar；my-interaction likedByMe/repostedByMe/commentedByMe，§7.3；repostOfId≠null → 一层 hydrate 原博卡片，不递归）。
- **`actions/weibo.ts` V2**：`toggleLikeAction` / `createCommentAction`（postId/content，≤1000）/ `createRepostAction`（postId/content 转评语必填，≤200）——session 复验 + updateTag("vblog-feed")（read-your-own-writes）。
- **`components/weibo/`**：
  - `ActionBar`（"use client"）：点赞乐观 toggle（先翻转+计数，失败回滚，值以服务端返回为准）；评论框内联展开（textarea ≤1000，成功 router.refresh）；转评语框内联展开（必填，成功 refresh）；viewerId=null → 三钮置灰；console `[weibo]` payload/result（规则 6）。
  - `CommentList`（RSC）：id ASC；小圆徽+用户名+时间；空态引导。
  - `PostCard`：转发标（↻）+ 时间戳 Link → `/weibo/<id>`；`RepostCard`（原博摘要：作者+时间+正文两行+≤4 缩略图，Link → 原博详情，嵌套一层）；底栏 = ActionBar。
  - `FeedList`：+ viewerId prop（透传 PostCard）。
- **`/weibo/[id]` 详情页**（新路由，◐ PPR）：App Shell + Suspense（同 /weibo 模式）；`getPost`（public OR own-private）→ PostCard（含 ActionBar）+ CommentList + 转发行（getReposts，?cursor= 翻页）；404 = 不存在/软删/私有非作者（notFound，同 db/item/[id]）。
- **smoke S9**（74 ✓）：toggleLike ±1/toggle 回读/likedByMe=false/不存在主博拒 → createComment ×2（comment_count=2；getComments id ASC）/超限拒（1001）→ createRepost（repost_count=1；getFeed 转发行自引用 repostOfId=baseId + repost?.id=baseId；getReposts 回读；不存在原博拒）→ FK 级联清零。
- **验证门**：lint（0/0）+ tsc（0）+ build（/weibo、/weibo/[id] ◐ PPR）+ smoke 74 ✓。

---

## 九、安全与质量清单

| # | 项 | 要求 |
|---|---|---|
| S1 | 登录守卫 | `proxy.ts` matcher `/weibo/*`、`/u/*/follow`、`/u/*/follower`；action 内 `getSessionUserId()` 复验（Redis GET + `status='active'`） |
| S2 | 可见性过滤 | feed / 列表查询 `WHERE visibility='public' OR user_id = me`；private 微博仅作者可见 |
| S3 | 软删过滤 | 所有列表 `AND deleted_at IS NULL` |
| S4 | 图片校验 | type（jpeg/png/webp/gif）、size ≤5MB、文件名随机（`randomBytes(8).hex`）；数量 ≤ POST_MAX_IMAGES（常量） |
| S5 | XSS | React 默认转义；@/# 高亮渲染为 `<a>`（非 `dangerouslySetInnerHTML`）；URL 属性校验（`/uploads/` 前缀或 OSS 域名白名单） |
| S6 | CSRF | Server Actions `allowedOrigins`（生产已配）；action 内复验会话 |
| S7 | 限流 | Redis INCR + EXPIRE（规则单源 `src/lib/auth/rate-limit.ts` `RATE_RULES`，fail-open）：发帖 10/60s、评论 20/60s、点赞 30/60s、转发 10/60s、关注/取关 20/60s、搜索 60/60s（按 IP，LIKE 无索引防扫表） | ✅ 已接入（2026-12-18）；smoke S13 验证窗口内 limit 次放行 + 第 limit+1 次拒 `retryAfter>0` |
| S8 | 计数一致 | 写时 `UPDATE vblog_post SET like_count = like_count + 1`；删除/取关 `-1`；GREATEST(0, …) 防负 |
| S9 | 时间 | 新表 `datetime(3)` + `CURRENT_TIMESTAMP(3)`；显示 `fmtCst` |
| S10 | FK CASCADE | vblog_*（post/comment/like/follow/image）→ `user_info.id` CASCADE；vblog_comment/like/image/mention → `vblog_post.id` CASCADE |

---

## 十、风险（R#）

| # | 风险 | 缓解 |
|---|---|---|
| R1 | **Feed IN 子查询性能**（关注 >1000 人时） | MVP 万级用户无碍；V4 拆 Redis SET `follow:{userId}` + `IN (:ids)` 或临时表 |
| R2 | **计数漂移**（并发写 +1/-1；vblog_post 计数 + vblog_user_follow_stat 两路） | MySQL `UPDATE ... SET count = count + 1` / `ON DUPLICATE KEY UPDATE` 原子；极端情况定期 `COUNT(*)` 校准脚本 |
| R3 | **图片存储扩展**（本地磁盘 → 多机） | ✅ Q1=A：`upload.ts` 抽象层（put/remove 接口），V3 切 OSS 只换实现不动调用方 |
| R4 | **cacheComponents × feed**（`cookies()` 在 Suspense 外） | 同 `HomeNav` 模式：`/weibo` = App Shell + `<Suspense>` 内 async feed；◐ PPR |
| R5 | **@提及 / #话题 解析误判**（正文含 `@` 或 `#` 但非提及/话题） | 正则保守：`@` 后接 `[a-zA-Z0-9_\u4e00-\u9fa5]{1,128}` 且匹配已有 username；`#词#` 两侧 `#` 闭合且 4–32 字 |
| R6 | **软删累积**（deleted_at 行不删） | 定期清理脚本（V3）：`DELETE WHERE deleted_at < NOW() - INTERVAL 90 DAY`（含 FK 链） |
| R7 | **无限滚动 × PPR**（feed 页壳静态、流式） | Suspense fallback = `FeedSkeleton`（PostCard 骨架 ×3）；无布局跳动 |

---

## 十一、与 plan.md 的关系

- `plan.md` = 全站 SSOT（目标 / 决策 / 进度 / 阶段交接）。
- `vblog_system.md` = 微博系统 SSOT（本文件；范围 / 决策 / 数据模型 / 分阶段 / 风险）。
- `user_system.md` = 用户系统 SSOT（已完成 U2d；U3/U4 余量与微博系统 V3 登录守卫交汇）。
- 互指：`plan.md` §五待办 + §六进度记录指向本文；本文引 `plan.md` §七交接。

---

## 十二、决策记录

| 日期 | 决策 | 备注 |
|---|---|---|
| 2026-12-10 | 微博系统立项；参考 weibo.com 裁剪至 F1–F11 核心功能 | 第一轮分析与规划（本文） |
| 2026-12-10 | D1 = 读扩散（pull）；D2 = 游标分页；D5 = 冗余计数列；D6 = 一级评论；D7 = 转发独立行；D13 = 软删除 | 第一轮默认值；D7 于第五轮改述为 repost_of_id 同表自引用（见下） |
| 2026-12-10 | **Q1–Q5 全部拍板**（第二轮 · 用户答复）：Q1 = A 本地磁盘起步 + `upload.ts` 抽象层适配 A/B（D3 定案）；Q2 = 新建 `vblog_user_follow_stat` 计数表，原则 = vblog 一律新表不动 user_info（D11 定案，8→9 表）；Q3 = 200 字 / 4 图（测试期，`constants.ts` 单源，后续放开）；Q4 = `#词#` 4–32 字按推荐；Q5 = 20 条/页（常量单源） | ✅ 已定；**讨论状态：用户 indication 尚需再深入讨论几轮才开工（未进 V0）** |
| 2026-12-10 | **D16 = vblog_ 表名前缀**（第三轮 · 用户拍板）：vblog 子系统全部新表加 `vblog_` 前缀；user 系统四表不动；列名/路由/Redis key 不受影响 | ✅ 已定；9 表改名全文落档 |
| 2026-12-10 | **D17 = MySQL 存储选型**（第四轮 · 用户拍板）：vblog 九表存 MySQL，不引入 MongoDB；六维对比（数据形态/feed/计数事务/运维/扩展/schema）MySQL 全胜或平手，仅分片一项 MongoDB 优但万级规模用不到 | ✅ 已定；D12（MVP 无 Redis 缓冲）同轮确认 |
| 2026-12-10 | **D18 = Q6–Q9 集成拍板**（第四轮 · 用户答复）：Q6 `/u/<username>` 归 vblog；Q7 Nav+UserMenu 两处都加微博入口；Q8 Nav 提升到 layout（RootNav）；Q9 独立子产品 + 复用站点视觉系统 | ✅ 已定；决策快照 = `info/vblog系统问题讨论.pdf` |
| 2026-12-10 | **D7 改述 + D19/D20**（第五轮 · 用户拍板）：D7 = repost_of_id 同表自引用（转发行自带 content = 转评语，原博计数 +1）；D19 = V0–V2 先行、V3 前补 U3/U4；D20 = V0（数据层）先行不碰 UI，Nav 提升随 V1 | ✅ 已定；可进 V0 |
| 2026-12-10 | **D21 = Turbopack dev 双形态信任**（V2 收尾）：`next.config.ts` `allowedDevOrigins: ["127.0.0.1", "localhost"]`——Turbopack dev 的 HMR/runtime 走 `/_next/*`，浏览器 origin（127.0.0.1）与监听 host（localhost）不同源时被拦 → client 组件不执行、hydration 不发生、事件不绑定。生产不受影响（同源） | ✅ 已定；V2 水合修复 |
| 2026-12-10 | **D22 = feed 游标含末条**（V2 收尾）：getFeed/getReposts `id <= cursor`（原 `id < cursor` off-by-one）——nextCursor = 上页末条 id，cursor 页应含本条；丢末条 = 翻页漏帖。getComments 不受影响（id ASC，`id > cursor` 语义正确） | ✅ 已定；实测 cursor=32 → posts:1 ✓ |
| 2026-12-11 | **D22 修订 = 游标严格小于**（V2.5b）：`<=` + 「加载更多」追加式组合在「首页全量」场景重复（page1 last=32，action 取 33 → `id<=33` → [33,32] 全重复）。修 = getFeed/getReposts 统一 `id < cursor`（cursor = 上页末条 id，天然不含本条）；nextCursor 仅 hasMore 时非空（到底 → null → 按钮消失，修「到底仍显示、点击全重复」）。getComments（`>`，ASC）不动。 | ✅ 已定；实测 22 条 seed：page1=20+按钮，点 → 21（delta+1 追加末尾）✓ |
| 2026-12-11 | **D23 = 转发/发帖即时更新 feed**（V2.5c，用户实测报「转发后没有立即更新 feed，要刷新页面才行」+「顶部发微博没有更新 feed，要刷新才行」）：根因 = FeedList 为 "use client"，posts 在本地 useState，`router.refresh()`/`updateTag` 重取 RSC payload **不回填本地 state**（与「加载更多」追加式同根因——本地 state 是孤岛）。修 = ① **转发**：`createRepostAction` 成功 → `getPost(res.id)` 取完整转发行 → `onReposted` 上抛 → FeedList 插顶。② **发帖**：`createPostAction` 成功 → `getPost(res.id)` 取完整原创行（`CreatePostResult.post?`）→ Composer `onCreated` → **WeiboBoard 客户端桥**（"use client"，持 FeedList imperative handle `prepend`）→ FeedList 插顶（Composer 与 FeedList 本是 page.tsx 两个独立 Suspense 槽，无共享父 client 边界 → 需桥）。附带：RepostButton 补转发计数显示（对称 CommentButton，本地态 +1）。`updateTag`/`router.refresh()` 仍调（权威后台回填，对本地 state 无效）。 | ✅ 已定；实测转发 99→113 插顶 + 计数 2→3 即时 ✓；发帖 T1/T2/R1 逐条插顶（115→116→117→118→119）免刷新 ✓（连发不卡，去重按 id） |
| 2026-12-11 | **D24 = vblog 路由标识 = `vblog_id`（不透明随机串）**（用户三顾虑：① username 定位是显示名，唯一约束只为防误解，作路由标识未来不可控；② 数字 id 暴露可枚举/推算注册量，单向 hash 不可逆定位不到；③ 派生 vblog 专用 b_user_id 兼得保护数字 id + 路径稳定）。拍板：**方案 A = 随机不透明 `vblog_id`**——`user_info` 加列 `vblog_id VARCHAR(16) NOT NULL UNIQUE`，注册时 `crypto.randomBytes(8).toString("base64url")`（11 字符 `[A-Za-z0-9_-]`，无 padding；UNIQUE 兜底 + 碰撞重试）；**永久不可变**（改名/改邮箱不影响 URL）。路由 `/u/<vblogId>`（段名 `[username]`→`[vblogId]`），页面 `vblog_id → user_id`（查 `vblog_id` 列）→ 走现有逻辑；数字 id 仍内部主键（FK/JOIN/计数），username 回归纯显示。**@提及**：`vblog_mention` 仍存 `user_id`（不改表），hydrate 时查 `user_info.vblog_id` 供 href——`@` 文字仍显 username，href = `/u/<vblog_id>`。**落地范围 = 一次到位**（加列 + 回填存量 + 迁移 + 路由/DAL/链接全切）。迁移 = `0002_*.sql`（ADD COLUMN + 回填 6 存量用户随机串）。 | ✅ 已实施（0002 迁移 dev ✓；`/u/<vblogId>` 路由 + DAL/链接全切；tsc/lint/smoke 92/build 绿；浏览器实测 profile/follower/@提及 href）。生产迁移待跑 `npm run migrate:0002`。 |

---

## 十三、进度记录

- **2026-12-10（第一轮 · 规划成文）**
  - ✅ weibo.com 游客视角侦察：feed 流结构（发布器/PostCard/热搜侧栏）、个人主页结构（`/u/<id>`：头像/用户名/粉丝/关注/转评赞/微博列表/相册）、搜索（需登录墙）、话题（`#词#`）
  - ✅ 用户系统现状盘点：四表 + Redis 会话 + `SessionUser`；Nav 两态；`cacheComponents` × `cookies()` 模式成熟
  - ✅ 数据模型设计：8 表（post/comment/postLike/userFollow/postImage/mention/topic/postTopic，第二轮改 vblog_ 前缀 → 9 表）；FK 链 + 索引草拟
  - ✅ Feed 查询设计：读扩散 UNION（关注 + 自身）；游标分页；互动状态批量查询
  - ✅ 分阶段 V1a–V1e（后改编号 V0–V4）；决策 D1–D15；待拍板 Q1–Q5；风险 R1–R7
  - ▶ **下一步**：用户拍板 Q1–Q5 → 启动 V0（数据层）

- **2026-12-10（第二轮 · Q1–Q5 拍板落档）**
  - ✅ Q1 = A（本地磁盘）+ `upload.ts` 抽象层适配 A/B（`put(key,file)→url` / `remove(key)`；V3 切 OSS 只换实现）→ D3 定案，R3 缓解定稿
  - ✅ Q2 = 新建 `vblog_user_follow_stat`（`user_id` PK / `follow_count` / `follower_count`；`ON DUPLICATE KEY UPDATE` 写时 ±1）；**原则：vblog 相关一律新表，`user_info`/`auth_credential`/两日志表零改动** → D11 定案；数据模型 8→**9 表**（§4.1 清单 + §4.5b + §4.9 类型 + V0 同步）
  - ✅ Q3 = **200 字 / 4 图**（测试期精简；F1/vblog_post.content/vblog_post_image.sort_order/image_count 全改；上限集中 `lib/weibo/constants.ts`：POST_MAX_CHARS / POST_MAX_IMAGES，后续放开 = 改常量）
  - ✅ Q4 = `#词#`（4–32 字）+ slug = encodeURIComponent，按推荐
  - ✅ Q5 = 20 条/页（FEED_PAGE_SIZE 常量单源，后续可改）
  - ✅ 文档同步：D3/D11/F1、§3.1（Q 表全绿 + 讨论状态注记）、§4.1/4.5b/4.6/4.9、§5.1（constants.ts）、§5.5、§6.1（4 图 2×2）、S4、R2/R3、§十二
  - ▶ **下一步**：继续深入讨论（用户 indication：数轮后再开工）→ 之后启动 V0（数据层，9 表）

- **2026-12-10（第三轮 · vblog_ 表名前缀）**
  - ✅ 用户拍板：vblog 子系统相关表一律 `vblog_` 前缀 → 记为 **D16**（与 Q2「vblog 一律新表」同族原则）。
  - ✅ 9 表改名落档：`vblog_post` / `vblog_comment` / `vblog_post_like` / `vblog_user_follow` / `vblog_user_follow_stat` / `vblog_post_image` / `vblog_mention` / `vblog_topic` / `vblog_post_topic`。
  - ✅ 全文同步（66 处表名引用）：§4.1 清单、§4.2–4.9 表结构与 FK 注释、§4.9 Drizzle 类型（`vblogPost.$inferSelect` 等）、§5.1 文件树、§7.1/7.3 feed SQL、§八 V0、S10、R2、§十二决策记录。
  - ✅ 列名/路由/Redis key 不带前缀（`post_id`、`/topic/<slug>`、`weibo:post:` 为列名/路由/键名，非表名）；user 系统四表不动。
  - ▶ **下一步**：继续深入讨论 → 之后启动 V0（数据层，9 表，vblog_ 前缀）

- **2026-12-10（第四轮 · 底层与集成）**
  - ✅ **D17 存储选型 = MySQL**：六维对比（数据形态/feed 查询/计数事务/运维成本/规模扩展/schema 演进）→ MySQL 五胜一平，仅分片一项 MongoDB 优但万级规模用不到；九表七表行式 + 强 FK，feed = JOIN + 子查询 + 游标分页，计数 = ACID 事务。结论：MySQL，九表，不动。
  - ✅ **D12 复核 = MVP 不上 Redis 缓冲层**：写敏感（发帖即见）+ 游标分页 = feed 缓存反模式；万级用户 MySQL 索引覆盖 5–20ms；计数已有 D5 冗余列；触发信号（P95>50ms / 日活>10万 / 实时热搜）再 re-evaluate；DAL 留 `cached()` 抽象点。
  - ✅ **Q6–Q9 拍板（D18）**：Q6 `/u/<username>` 归 vblog（user_system 贡献 user_info）；Q7 Nav links「微博」+ UserMenu「我的主页」两处都加；Q8 Nav 提升到 `layout.tsx`（RootNav，删 page.tsx HomeNav，6+ 路由不重复）；Q9 独立子产品 + 复用站点视觉系统（abyss/gold/line/rounded-2xl，风格与主站一致）。
  - ✅ **决策快照 PDF**：`info/vblog系统问题讨论.pdf`（决策/非技术受众，HTML→PDF；白色纸底 + 金色点缀，打印友好，小面积底色仅用于表头/卡片；7 section：讨论脉络/已定决策/存储选型/Redis/集成 Q6–Q9/集成汇总/下一步）。
  - ▶ **下一步**：继续深入讨论（用户 indication：数轮后再开工）→ 之后启动 V0（数据层，9 表，vblog_ 前缀）+ 集成改造（Nav 提升 layout）。

- **2026-12-10（第五轮 · D7 改述 + D19/D20 · 可进 V0）**
  - ✅ **D7 改述**：转发模型 = `vblog_post.repost_of_id` 同表自引用（原「独立行 repost 表」方案废弃；§4.2 schema 即定案）。转发行自带 `content` = 转评语（必填）；转发时原博 `repost_count` +1；转发列表 = `idx_post_repost_of`。D16 9 表清单不变（无 repost 表）；S10 FK CASCADE 已覆盖（repost_of_id → vblog_post.id）。
  - ✅ **D19 = U3/U4 余量时序**：V0–V2 先行（不依赖 proxy；feed 页读会话走 HomeNav Suspense + `getSessionUserId()` 内联）；V3 前补 U3/U4（proxy.ts 守卫 + UserProvider）。U3/U4 = user_system.md 余量，非 vblog 阻塞。
  - ✅ **D20 = 开工顺序**：V0（数据层，9 表 + DAL）先行，不碰 UI；Q8 Nav 提升 layout 随 V1（feed 页依赖 RootNav）；U3/U4 随 V3。依赖链 V0 → {V1, V2} → V3 → V4 不变。
  - ✅ **讨论状态收口**：Q1–Q9 + D1–D20 全定 → 可进 V0。
  - ▶ **下一步**：启动 V0（schema.ts 追加 9 表 + drizzle-kit generate + 迁移 + dal.ts 骨架）。

- **2026-12-10（第六轮 · V0 数据层落地）**
  - ✅ **9 表**（`schema.ts` vblog_ 前缀，§4.1/4.2–4.9）：vblog_post（19 列含 visibility/like_count/repost_count/comment_count）/ vblog_post_image / vblog_post_like / vblog_comment / vblog_post_topic（UNIQUE post+topic）/ vblog_mention（UNIQUE post+mentioned）/ vblog_user_follow / vblog_user_follow_stat（follow_count/follower_count，PK=follower_id）/ vblog_topic（UNIQUE slug）。FK `ON DELETE CASCADE`；软删 `deleted_at`；`visibility` varchar(8)。
  - ✅ **`lib/weibo/dal.ts`**：getFeed（关注 UNION 自身 + 游标 id DESC + hydrate 计数/likedByMe/repostedByMe/commentedByMe）/ getPost（单条 + viewer 互动状态）/ getUserProfile（骨架，V3）。
  - ✅ **smoke S7**（48 ✓）：插 4 主博 → getFeed 首屏软删过滤/id DESC → nextCursor → 游标翻页空 → getPost 回读/软删不可见/私有过滤 → likedByMe（点赞后回读 true，计数不动）→ FK 级联清零。
  - ✅ lint/tsc/build/smoke 全绿。提交 `c38dd83`。
  - ▶ **下一步**：V1（发布 + feed 全链）。

- **2026-12-10（第七轮 · V1 发布 + feed）**
  - ✅ **`lib/weibo/constants.ts`**：常量单源（POST_MAX_CHARS=200 / POST_MAX_IMAGES=4 / FEED_PAGE_SIZE=20 / TOPIC_LEN 4–32 / IMAGE_TYPES+EXT / IMAGE_MAX_BYTES=5MB / UPLOAD_ROOT=public/uploads）。
  - ✅ **`lib/weibo/parse.ts`**：parseContent（@提及 + #话题）+ topicName/topicSlug。坑：`\p{L}` 需双反斜杠。
  - ✅ **`lib/weibo/upload.ts`**：Q1=A 本地磁盘（put/remove；key=`<yyyymm>/<random>.<ext>`；MIME/size 兜底）。
  - ✅ **`dal.createPost`**：正文校验 → insert → vblog_post_image（sort_order）→ parseContent → vblog_mention（username→user_info.id）→ vblog_topic UNIQUE upsert（post_count+1）+ vblog_post_topic。hydrate 补全。
  - ✅ **smoke S8**（56 ✓）：createPost（@提及+#话题）→ getPost topics/mentions/username 回读 → vblog_topic post_count=1 → vblog_mention 回读 → 超限拒 → FK 级联清零。
  - ✅ **`actions/weibo.ts`**（"use server"）：createPostAction — session 复验 → FormData（content/images dataURL）→ dataURL→Buffer → upload.put → createPost → updateTag("vblog-feed")。
  - ✅ **`/weibo` 页**（App Shell + Suspense，◐ PPR）：壳静态；登录态槽/Composer/feed 各 Suspense 流式。坑：cacheComponents 下 searchParams 移入 Suspense 内。
  - ✅ **`components/weibo/`**：Composer / FeedList / PostCard / PostBody / PostImages。Nav「微博」入口。
  - ✅ 验证：登录态发布文字帖 → feed 即时可见；配图链（canvas PNG → dataURL → put → DB → `/uploads/` 渲染）；smoke 56 ✓；build ◐。
  - ✅ lint/tsc/build/smoke 全绿。提交 `208cdb0`（V1）+ `e2d77eb`（V1b）。
  - ▶ **下一步**：V1c（可见性语义修正）→ V2（互动）。

- **2026-12-10（第八轮 · V1c 可见性语义修正）**
  - ✅ **问题（用户反馈）**：①发帖无「公开/仅自己看」选项；②feed 只有自己的帖可见——期望全员可见（除非选「仅自己」）。
  - ✅ **根因**：getFeed 原为关注流（follow UNION self）——vblog_user_follow 零行 → 只剩自己的帖；createPostAction 硬编码 visibility:"public"。
  - ✅ **修正（可见性 = 唯一门槛，feed = 全站 public 流；follow 留 V3）**：getFeed/getPost 改 `public OR (own private)`（viewer>0）；createPostAction 从 FormData 读 visibility；Composer 可见性开关（默认 public）；PostCard private「仅自己」徽标。
  - ✅ **验证**：smoke 59 ✓（全站流他用户可见 public / private 新建帖他用户不可见 / getPost 私有非作者 null）；浏览器端到端——登录态切「仅自己」发帖 → DB visibility=private + 徽标；匿名 session feed 9 帖：见公开帖、不见「仅自己看」。lint/tsc/build 绿。提交 `553c156`。
  - ▶ **下一步**：V2（互动：评论/点赞/转发写路径）。

- **2026-12-10（第九轮 · prod 部署包 + 配图三坑排查）**
  - ✅ **部署包 `scripts/deploy/2026-12-10/`**：migrate.ts（自包含、幂等：9 表 vblog_* + FK×15 + INDEX×12 内联建表；前置检查四表基线；回读核验列名清单）+ 0001_boring_chamber.sql（canonical source）+ README.md。package.json 加 `migrate:weibo` script。验证：dev 库 drop→migrate（9 表 fresh ✓）→ idempotent 重跑 ✓ → restore（10 帖/6 图/1 提及/2 关联/1 话题）→ smoke 59 ✓ → lint/tsc/build 绿。提交 `efd87bc` + `c659b7d`。
  - ✅ **prod 部署**：用户 git pull → `npm run migrate:weibo`（读 .env.local DATABASE_URL；幂等可重跑）。
  - ✅ **配图三坑连环排查（§5.5.1 全记录）**：
    - **坑 ①**：图写进去、路径对，`/uploads/...` 404 → 根因 = `next start` boot 时缓存 `public/`，运行期新增文件不生效。修 = 重启（即时）/ nginx 直出 `/uploads`（根治）。
    - **坑 ②**：nginx 直出后 403 Forbidden → 根因 = `www-data` 以 other 身份读，`/root` 0700 无 `o+x` 穿不过。修 = `chmod o+x /root`（owner/root 跑，不用切用户）。
    - **坑 ③**：「有的图行有的不行」（未超 3M）→ 根因 = 尺寸关：③ bodySizeLimit 3MB 只容 2.25MB 原图（5MB×4/3=6.67MB body）；④ nginx client_max_body_size 默认 1m → 413。修 = ③ `bodySizeLimit: "8MB"`（rebuild + restart）+ ④ nginx `client_max_body_size 30m`（`nginx -s reload`）。
  - ✅ **最终状态**：①(5MB) ≤ ②(6.67MB body) ≤ ③(8MB) ≤ ④(30m)，全链通；3MB 图可传、`/uploads/...` 200。提交 `8381503`（deploy README）+ `5ef2feb`（vblog_system §5.5）+ `be1fdcc`（next.config + deploy README）+ `fa60fc8`（vblog_system §5.5.1）。
  - ▶ **下一步**：V2（互动：评论/点赞/转发写路径）。

- **2026-12-10（第十轮 · V2 互动，分叉 `vblog-v2`）**
  - ✅ **分叉开工**：用户拍板「V2 开工，开个分叉，全部完成后再合并回 main」→ `git switch -c vblog-v2`（基线 c17ab5b）。
  - ✅ **`lib/weibo/types.ts`**（新）：DAL 类型迁出（FeedPost/FeedComment/PostRow 等）；「use server」只能导出 async（TS71011），组件直接 `from "@/lib/weibo/types"`。
  - ✅ **`dal.ts` V2**：createComment（≤1000；comment_count+1 GREATEST）/ toggleLike（uk_like toggle；ER_DUP_ENTRY 幂等；like_count ±1）/ createRepost（自引用行 repost_of_id；repost_count+1）/ getComments（id ASC）/ getReposts（id DESC；RepostsResult）/ hydratePosts（repost 原博一层卡片）+ createPost（mention/topic 落库保留）。
  - ✅ **`actions/weibo.ts`**：toggleLikeAction / createCommentAction / createRepostAction（session 复验 + updateTag("vblog-feed")）。
  - ✅ **`components/weibo/`**：ActionBar（"use client"；点赞乐观 toggle + 回滚；评论/转评内联框；未登录置灰）+ CommentList（RSC，id ASC）+ PostCard（转发标/时间戳 Link/RepostCard 原博摘要）+ FeedList（viewerId 透传）。
  - ✅ **`/weibo/[id]`**（新，◐ PPR）：getPost → PostCard + CommentList + 转发行（?cursor=）；404 = 不存在/软删/私有非作者。
  - ✅ **smoke S9**（74 ✓）：赞 ±1/toggle 回读/不存在拒；评论 ×2/超限拒；转发 repost_count/转发行自引用/getReposts；FK 级联清零。
  - ✅ lint/tsc/build/smoke 全绿；build：/weibo、/weibo/[id] 均 ◐ PPR。
  - ▶ **下一步**：浏览器全流程验收（登录态点赞/评论/转发 + 390/1440 vision）→ 合并回 main。

- **2026-12-10（第十一轮 · V2 收尾：水合修复 + 分页 off-by-one；合并回 main）**
  - ✅ **水合修复（D21）**：dev log `Blocked cross-origin request to /_next/hmr`——Turbopack runtime `/_next/*` 被 origin 检查拦截（127.0.0.1 ≠ localhost）→ client 组件不执行（0 fiber、事件不绑、按钮假死）。修 = `next.config.ts` `allowedDevOrigins: ["127.0.0.1", "localhost"]`；重启 dev server 后 fiber 出现、单 header、登录态正常。
  - ✅ **分页 off-by-one（D22）**：`cursor=32`（首页末条 id）页 posts:0——`id < cursor` 丢末条。修 = getFeed/getReposts `id <= cursor`（cursor = 上页末条 id，含本条）；实测 cursor=32 → posts:1（id32「服务器测试」）✓。getComments 不受影响（id ASC）。
  - ✅ **浏览器全流程验收（harness，viewer=18 reeman）**：点赞 toggle（title/aria-pressed/计数，刷新持久）✓；评论（计数+1、入列、持久）✓；转发（新转发行在顶、RepostCard 原博卡片、持久）✓；发帖（Composer、14 卡在顶、持久）✓；分页「加载更多」→ `?cursor=32` → page2 正确（1 卡）✓；登录态全程保持 ✓。
  - ✅ **V2.5 feed 内联评论预览**（同分支，提交 `6a1fb97`）：hydratePosts withComments + CommentPreview（最新 3 条，共 N 条跳详情，查看全部展开）+ PostCardFooter（乐观回填桥）。
  - ✅ lint（仅旧临时脚本 2 error，非本链；该脚本已删，见 .gitignore `/scripts/tmp-*`）/ build（/weibo、/weibo/[id] ◐ PPR）绿。
  - ✅ **合并回 main**：`vblog-v2` fast-forward（V2 + V2.5 + 收尾 = `01c7d35`/`6a1fb97`/`6255859`）。main 领先 atom/main。
  - ✅ **双底栏修复（`b533048`，用户实测报）**：PostCard L110 无条件渲 `<ActionBar>` + `latestComments !== undefined` 分支再渲 PostCardFooter（内嵌 ActionBar）→ **feed 卡片两个底栏**（点赞/评论/转发重复两行）；详情页 latestComments=undefined 走 else 分支恰一个，故正常。修 = 去 L110，统一三元（feed → PostCardFooter，详情/转发 → 裸 ActionBar）。实测 13 卡 = 13 footer（perCard 全 1）✓。
  - ✅ **「加载更多」改追加式（`0610fa8`，V2.5b，用户实测报「按了以后之前的 feed 都没了」）**：旧 = `<a href>?cursor=` 整页导航（前页被顶掉）。修 = FeedList → "use client"（posts/nextCursor 本地 state）+ `loadMoreAction(cursor)` server action（getFeed 下一页 → 追加，去重按 id）；DAL 游标统一 `id < cursor`（严格小于，D22 修订）+ nextCursor 仅 hasMore 非空（到底按钮消失）。实测 22 条 seed：page1=20+按钮 → 点 → 21（delta+1，新帖追加末尾、原 20 全在）→ 到底按钮 GONE ✓；14 条 < 20 → 无按钮 ✓。tsc/build 绿。
  - ✅ **转发即时更新 feed（V2.5c，D23，用户实测报「转发后没有立即更新 feed，要刷新页面才行」）**：根因 = FeedList "use client" 本地 useState 孤岛，`router.refresh()` 不回填。修 = `createRepostAction` 成功 → `getPost(res.id,userId)` 取完整转发行（含原博摘要 `repost`）随 `{ok,id,post}` 回客户端（types `CreateRepostResult.post?`）→ ActionBar/PostCardFooter/PostCard `onReposted` 上抛 → FeedList 插 posts 顶部（按 id 去重 + feed 内原博 `counts.repost` +1）。附带 RepostButton 补转发计数显示（对称 CommentButton，本地态 +1）。实测转发 99 → 新转发行 113 立即插顶（16→17…逐条 +1，原卡全在）+ 原博计数 2→3 即时、免刷新 ✓；删除测试转发 111/112/113 + 回补计数（99 基线 1，109=0，live=16 还原）✓。tsc/lint/build 绿。
  - ✅ **发帖即时更新 feed（V2.5c，D23，用户实测报「顶部发微博没有更新 feed，要刷新才行」）**：同根因（FeedList 本地 state 孤岛，`updateTag` 不回填）。修 = ① `createPostAction` 成功 → `getPost(res.id,userId)` 取完整原创行随 `{ok,id,post}`（types `CreatePostResult.post?`；删 actions/weibo.ts 局部重复 `CreatePostResult`，统一 types 源）。② Composer `onCreated(p)` 上抛。③ **WeiboBoard 客户端桥**（新，"use client"）：Composer 与 FeedList 本是 page.tsx 两个独立 Suspense 槽（无共享父 client 边界）→ 桥持 FeedList imperative handle（`forwardRef`+`useImperativeHandle`，`prepend(p)` 插顶去重）→ Composer onCreated → `feedRef.prepend(p)`。④ FeedList 改 `forwardRef`（去 useEffect+prop，避 `react-hooks/set-state-in-effect`）；详情页转发行 FeedList 不传 ref → 纯自管。实测发帖 T1/T2/R1 逐条插顶（115→116→117→119）免刷新、连发不卡 ✓；删探针帖 116/117/119（用户真实帖 114/115/118 保留，live=19 还原）✓。tsc/lint/build 绿。
  - ▶ **下一步**：V3（关注 + 个人主页；proxy.ts 守卫随 U3/U4 余量）。

- **2026-12-11（第十二轮 · V3 关注 + 个人主页 + 话题页；分叉 `feat/weibo-v3` → 合并回 main）**
  - ✅ **分叉开工**：`git switch -c feat/weibo-v3`（基线 `7fc24e5`）。
  - ✅ **DAL（`lib/weibo/dal.ts`）**：`toggleFollow`（vblog_user_follow UNIQUE follower+followee；ER_DUP_ENTRY 幂等；follow_count/follower_count GREATEST 防负）/ `getFollowList` & `getFollowerList`（游标 id<cursor，每页 20，hydrate 头像/用户名/简介/isFollowing）/ `getUserProfile` 完整版（从 V0 骨架补全：`isFollowing` + `stats{postCount,followCount,followerCount}`；入参 vblogId → user_id）。
  - ✅ **Server Actions**：`toggleFollowAction`（session 复验）；V3 共增 `loadMoreFollowAction`/`loadMoreUserPostsAction`/`loadMoreTopicPostsAction`（追加式加载更多，同 D22/D23 模式）。
  - ✅ **组件**：`FollowButton`（"use client"；乐观 toggle + 回滚；未登录置灰）/ `FollowListClient`（关注/粉丝列表，追加式）/ `UserProfileCard`（头像/用户名/简介 `user_info.extra.bio` + 计数行「微博 N · 关注 N · 粉丝 N」+ [关注/已关注]）。
  - ✅ **页面**：`/u/[username]`（个人主页，公开，◐ PPR）/ `/u/[username]/follow` & `/follower`（登录守卫「登录后可见」）/ `/topic/[slug]`（话题页，`getTopicPosts`；随 V3 提前建）。Nav/UserMenu「我的主页」+「我的粉丝」。
  - ✅ **smoke S10**（92 ✓）：关注 toggle（follow_count/follower_count ±1、ER_DUP_ENTRY 幂等、回读 isFollowing）/ getFollowList/getFollowerList / getUserProfile stats。
  - ✅ lint/tsc/build/smoke 全绿；build：`/weibo`、`/weibo/[id]`、`/u/[username]`、`/u/[username]/[kind]`、`/topic/[slug]` 均 ◐ PPR。提交 `34eecff`。
  - ✅ **V3 修复（用户实测报）**：①`9dcf871` — FeedList「加载更多」闭包序列化（追加式 stale closure）+ 话题页标题双井号；②`2711311` — **退出登录回退微博主页**（UserMenu 退出后 `router.push("/weibo")`，个人页不残留）+ **关注/粉丝列表登录守卫**（未登录「登录后可见」，防信息泄漏）。
  - ▶ **下一步**：D24（vblog_id 路由标识）→ V4（搜索 + deletePost + 视觉）。

- **2026-12-11（第十三轮 · D24 vblog_id 路由标识；合并回 main）**
  - ✅ **决策（§十二 D24，方案 A）**：`user_info` 加列 `vblog_id VARCHAR(16) NOT NULL UNIQUE`（`uk_vblog_id`）= `crypto.randomBytes(8).toString("base64url")`（11 字符，永久不可变）。路由 `/u/<vblogId>`，段名 `[username]`→`[vblogId]`；数字 id 内部主键，username 回归纯显示。
  - ✅ **落地（一次到位，`fdeacb6`）**：`schema.ts` `userInfo.vblogId` + `SessionUser.vblogId`；`lib/auth/vblog-id.ts`（`generateVblogId`，碰撞重试）；`createUserRecord` 注册自动生成；`getUserProfile`/`getOwner`/链接生成器全切 vblog_id；`PostBody`/`PostCard` @提及 href = `/u/<vblogId>`（hydrate 查 `vblog_id`，未解析回退纯文本）；段目录 `[username]`→`[vblogId]`（git rename）。
  - ✅ **迁移 `0002_vblog_id`**（`scripts/migrate-0002-vblog-id.ts` = `npm run migrate:0002`；幂等）：ADD COLUMN（nullable，若不存在）→ 回填 NULL 行随机 base64url（UNIQUE 碰撞重试）→ MODIFY NOT NULL → CREATE UNIQUE `uk_vblog_id`（若不存在）→ 校验（rows=distinct、无空值）。`.sql` 存档 = `src/lib/db/migrations/0002_vblog_id.sql`。**dev 实演**：6 用户回填、6 distinct、0 empty、重跑幂等 ✓。
  - ✅ **smoke S10 修**：getUserProfile 入参改 vblogId（`vblogIdOf(uid)` 查列）→ 92 ✓。lint/tsc/build 绿。
  - ✅ **合并回 main**：`feat/weibo-v3` fast-forward（`34eecff`/`9dcf871`/`2711311`/`fdeacb6`）。
  - ▶ **下一步**：生产部署（`scripts/deploy/2026-12-12/`，含 schema 变更 0002）→ V4。

- **2026-12-12（第十四轮 · 生产部署包 2026-12-12；V2→V3 / D24 升级）**
  - ✅ **部署包 `scripts/deploy/2026-12-12/`**（提交 `dbfa4d0`）：README（提交链 efd87bc→fdeacb6、范围、8 新 actions、migrate:0002 步骤、验收点）+ `verify-prod.ts`（只读核验：9 表 + V2/V3 依赖列 + **D24 vblog_id NOT NULL/uk_vblog_id/回填完整** + uk_like/uk_follow）。
  - ✅ **与 2026-12-11 不同 = 有 schema 变更**（0002_vblog_id）：生产机先 `npm run migrate:0002`（幂等）再 `npm run build` + restart。
  - ✅ **verify-prod.ts 自加载 .env.local**（`53815a5`，生产机修）：`npx tsx` 不自动读 `.env.local`（项目惯例 `node --env-file=.env.local --import tsx`）→ 脚本在 DATABASE_URL 缺席时从仓库根 `.env.local` 解析 KEY=***（零依赖，不覆盖 runtime env；`--env-file` 形式仍优先）。裸 `npx tsx` 实测全 ✓。**坑：须在仓库根（process.cwd()）跑**。
  - ✅ **生产部署完成**（用户执行）：git pull → migrate:0002 → build → restart。
  - ▶ **下一步**：V4（`/search?q=` LIKE + `deletePostAction` 软删 + 视觉/a11y）；U3 proxy.ts 守卫 / U4 UserProvider / Q8 Nav-in-layout 余量。

- **2026-12-18（第十五轮 · 上线前安全底线 + U3/U4 余量 + 写路径事务化 + 缩略图 + D10 口径统一；工作区未提交）**
  - ✅ **安全底线（任务 #2）**：① 限流单源 `src/lib/auth/rate-limit.ts`（`RATE_RULES` + `rateLimit` + `rateLimitMessage`，Redis INCR+EXPIRE 固定窗口 `rl:{bucket}:{id}:{windowIndex}`，fail-open）——登录/OTP/发帖/评论/点赞/转发/关注/搜索/用户名预检/安全邮箱 OTP 全接入；② OTP 非 mock 分支不写 Redis（直接 throw，防 `888888` 绕过）；③ 前端 `console.log` 全清（weibo 详情/FeedList/ActionBar/Composer 的 payload/result 日志；仅留 `otp.ts` mock stdout）；④ 封禁读侧失效（`getSessionUserId` → `isActiveUser` 不通过 → 删键 + 清 cookie）；⑤ 上传失败清理（`cleanupUploads` 同时删原图 + 缩略图）。
  - ✅ **微博写路径事务化（任务 #4，D17 ACID 落地）**：`createPost`（post → image → mention → topic upsert → post_topic → post_count+1）、`createComment`（comment + comment_count+1）、`toggleLike`（uk_like toggle + like_count ±1，ER_DUP_ENTRY 幂等）、`createRepost`（转发行 + 原博 repost_count+1）、`deletePost`（软删 + 原博 repost_count-1）、`toggleFollow`（uk_follow toggle + follow/follower stat GREATEST）全部 `db.transaction(async (tx) => …)`；`bumpFollowStat(tx, …)` 走 tx；`Tx` 类型 = `Parameters<Parameters<typeof db.transaction>[0]>[0]`。
  - ✅ **缩略图（任务 #4，D4）**：`upload.ts` put 内 sharp 生成 `<name>.thumb.webp`（最长边 ≤400、quality 78、`withoutEnlargement`），失败退回原图 url；`UploadResult.thumbUrl` + `thumbKeyOf(key)`；`CreatePostInput.thumbUrls` 贯通 action → DAL → `vblog_post_image.thumb_url`；清理时 `remove(k)` + `remove(thumbKeyOf(k))`。
  - ✅ **D10 口径统一（任务 #5）**：`getFeed` 删除 follow UNION，改为 `visibility='public' OR (visibility='private' AND user_id = viewer)`——**关注关系不拓宽可见性**，private = 仅自己；smoke S13 验证（关注者 feed 不含 private、含 public；作者 feed 含 private；`getPost(priv, 关注者)` null；取关还原）。
  - ✅ **U3/U4 余量（任务 #3）**：`/recover` 找回密码（`actions/recover.ts` + `RecoverClient` + `app/recover/page.tsx`）；`src/proxy.ts` 守卫（matcher `/weibo/:path+`、`/u/:vblogId/follow`、`/u/:vblogId/follower`，未登录 → `/login?next=`）；`/login` 落地页（`LoginLanding` 派发 `aion2:open-login` 事件 → Nav LoginModal 带 next 自动弹）；`UserProvider`/`UserContext` + Nav 提升 root layout（无 props，`useUser()`）。
  - ✅ **smoke S13（139 ✓，原 122）**：限流窗口 / 封禁读侧 / D10 关注者不可见 private / 事务（评论·点赞·转发·软删回补）/ 缩略图（800×600 PNG → `.thumb.webp` 落盘 >0 字节）回读；清理段 SCAN 删 `rl:*smoke-*` 键；`public/uploads/209901` 空目录已删。
  - ✅ **验证**：tsc 0 / lint 0 error（2 原有 smoke unused warning）/ build 绿（`/weibo`、`/weibo/[id]`、`/u/[vblogId]`、`/u/[vblogId]/[kind]`、`/topic/[slug]` ◐ PPR；`/login` ƒ、`/recover` ◐；ƒ Proxy）/ smoke 139 ✓。**工作区未提交**（HEAD `87215d8`，28 改 + 10 新文件）。
  - ▶ **下一步**：视觉/a11y 收尾（390/360/1440 + `docs/` 基线）；`DEV_PREFILL_PASSWORD` 上线前移除；提交/push 由用户执行。

- **2026-12-18（第十六轮 · 历史图片缩略图回填）**
  - ✅ **`scripts/backfill-thumbs.ts`（`npm run backfill:thumbs [-- --dry-run]`，幂等）**：对 `vblog_post_image` 中 `thumb_url` 未指向 `.thumb.webp` 的行——读原图 → sharp 生成 `<basename>.thumb.webp`（≤400 边、q78、`withoutEnlargement`）→ 写盘 → `UPDATE thumb_url`；原图保留（详情/点开看大图仍用原图）；缩略图已存在 → 只补 DB；sharp 失败/原图缺失 → skip 不中断；已是 `.thumb.webp` 且文件在 → 跳过。
  - **动机**：V2 之前的旧图 `thumb_url` = 原图（≈1MB JPEG），Feed 卡片直接加载原图 → 登录/退出 `router.refresh()` 重取 RSC 时图片多、慢（用户体感 >3s；实测刷新本身 <1s，慢在旧图）。
  - **dev 实测**：10 行中 7 张需补（#1–#7），`saved≈2508KB`（975KB→11KB ×2、249KB→17KB、204KB→10KB、89KB→13/12KB、1KB→0.3KB）；复跑幂等 `made=0 skipped=10`；Feed 实测 4 张首屏图全部 `thumb.webp`（400px 渲染 ok），lazy 图按需加载。
  - ▶ **生产**：部署后跑一次 `npm run backfill:thumbs -- --dry-run` → 确认 → `npm run backfill:thumbs`（纯本地文件 + DB UPDATE，无 schema 变更）。

- **2026-12-18（第十七轮 · 头像静态化：/weibo 9.6MB → 134KB）**
  - **根因**：`extra.avatar` 存的是 base64 dataURL（121–278KB/张），Feed 每张卡片、每条评论、每个转发都原样内联一遍 → `/weibo` HTML **9.6MB**（98.6% 是头像 dataURL，60 处）、RSC payload 4.79MB；TTFB 仅 16ms（服务端不慢，是传输+解析慢）。
  - ✅ **`src/lib/avatar.ts`**（新）：`resolveAvatar(userId, raw)` 读侧归一——已是 `/uploads/...` URL 原样返回；旧 dataURL → `saveAvatarFromDataUrl()`（sharp ≤128px WebP q82、`fit:cover`）落盘 `public/uploads/avatars/<id>.webp` + 回写 `extra.avatar`（懒迁移，只发生一次）；转换失败退回 dataURL 不阻断渲染。`isAvatarUrl()` / `avatarUrlOf()` / `AVATAR_MAX_EDGE=128` / `AVATAR_QUALITY=82`。
  - ✅ **写侧**：`setAvatarAction` 解码校验后 → `saveAvatarFromDataUrl` → `extra.avatar = url`（不再存 dataURL）；`getAvatarAction` 同走 `resolveAvatar`。
  - ✅ **读侧全接入**：`weibo/dal.ts`（`hydrateAuthors` 批量并发归一 / `getUserProfile` / `toFollowUserItem` 改 async / `searchUsers`）、`auth/dal.ts getSessionUserByAuthId`、`UserProvider.getSessionUser`、`/weibo` `/u/[vblogId]` `/topic/[slug]` 的 `viewerAvatar`、`account/page.tsx`。
  - ✅ **`scripts/backfill-avatars.ts`**（`npm run backfill:avatars [-- --dry-run]`，幂等）：`extra.avatar` 仍是 dataURL 的用户 → sharp 转 WebP 写盘 + `JSON_SET(extra,'$.avatar', url)`；dev 实测 3 用户（16/18/189）已迁移（121–278KB → ~3KB，128×128）。
  - **dev 实测**：`/weibo` HTML **9,637,053 → 133,518 字节（-98.6%）**；`data:image/jpeg;base64` 计数 60 → **0**；头像 URL 30 处（浏览器只下载 3 个 webp ≈ 9KB，HTTP 缓存复用）；FCP 72ms / load 896ms；其余页：`/` 189KB、`/search` 75KB、`/u/<id>` 58KB。tsc 0 / lint 0 / build 绿 / smoke 139 ✓。
  - ▶ **生产**：部署后跑一次 `npm run backfill:avatars -- --dry-run` → `npm run backfill:avatars`（纯本地文件 + DB UPDATE，无 schema 变更）；之后访问 `/weibo` 即降为百 KB 级。

---

*与 plan.md / user_system.md 关系：plan.md = 全站 SSOT；user_system.md = 用户系统 SSOT；本文 = 微博系统 SSOT。全站里程碑记 plan.md，微博系统实施细节、决策、阶段进度记本文。*
