# 部署包 · 2026-12-11 — 微博系统 V2 / V2.5 / V2.5b（代码升级，零 schema 变更）

> 每次部署新建一个 `scripts/deploy/<date>/` 子文件夹隔离；本包只含本次部署所需。
> 对应提交链（生产基线 `efd87bc` = 2026-12-10 九表迁移之后）：
> `01c7d35`（V2 互动闭环）→ `6a1fb97`（V2.5 评论预览）→ `6255859`（V2 收尾 D21/D22）→
> `b533048`（双底栏修复）→ `0610fa8`（V2.5b 追加式加载更多 + 游标严格小于）→ `f297c0e`（文档）。

## 内容

| 文件 | 说明 |
|---|---|
| `README.md` | 本文件（升级说明 + 运行步骤）。 |
| `verify-prod.ts` | **回读核验脚本**（自包含、幂等、只读）：确认生产库 9 张 `vblog_*` 表 + V2 互动写路径依赖的列齐备；打印新 server actions 清单。不写库。 |

> **无新迁移**：`git diff efd87bc..HEAD -- src/lib/db/schema.ts src/lib/db/migrations/` 为空；
> migrations 仍为 `0000_u2f` + `0001_boring_chamber`（生产基线已含）。V2/V2.5/V2.5b 互动
> （点赞/评论/转发/加载更多）全走既有 9 表，**零 schema 变更** → 升级 = 代码部署，不跑 migrate。

## 范围（相对生产基线 `efd87bc`）

| 块 | 提交 | 内容 |
|---|---|---|
| **V2 互动闭环** | `01c7d35` | `toggleLikeAction`/`createCommentAction`/`createRepostAction`（DAL + Actions，GREATEST 防负、ER_DUP_ENTRY 幂等）+ `ActionBar`（乐观 toggle / 内联评论转发框）+ `CommentList` + `/weibo/[id]` 详情页（◐ PPR，PostCard + RepostCard 原博摘要）+ `types.ts` 迁出。 |
| **V2.5 评论预览** | `6a1fb97` | feed 内联评论预览（`hydratePosts` withComments，每帖最新 `FEED_COMMENT_PREVIEW`=3 条）+ `CommentPreview`（'use client'）+ `PostCardFooter`（客户端桥，乐观回填）+ `viewerUsername` 链。 |
| **V2 收尾** | `6255859` | `next.config` `allowedDevOrigins`（dev-only，生产无关）+ getFeed/getReposts 游标 off-by-one。 |
| **双底栏修复** | `b533048` | PostCard 去 L110 无条件 ActionBar，统一三元（feed → PostCardFooter，详情/转发 → 裸 ActionBar）。 |
| **V2.5b 追加式加载更多** | `0610fa8` | FeedList → "use client"（posts/nextCursor 本地 state）+ `loadMoreAction` server action（追加，去重按 id）+ DAL 游标统一 `id < cursor`（严格小于）+ `nextCursor` 仅 hasMore 非空（到底按钮消失）。 |

**新增 server actions（需 rebuild 注册）**：`toggleLikeAction`、`createCommentAction`、`createRepostAction`、`loadMoreAction`。

## 运行（生产机，仓库根目录）

```bash
# 前提：.env.local 已指向生产库（DATABASE_URL=mysql://…/db_aion2_prod）
# 前提：2026-12-10 九表迁移已跑过（npm run migrate:weibo）—— 本次无新迁移，跳过即可。

# ① 拉代码
git pull   # → main（含本包提交链）

# ② （可选）回读核验：9 表 + V2 依赖列齐备（只读，不写库）
npx tsx scripts/deploy/2026-12-11/verify-prod.ts

# ③ 重建 + 重启（next.config bodySizeLimit 8MB + 新 actions 均构建期生效）
npm run build
pm2 restart <app>   # 或 systemctl restart <unit>
```

幂等可重跑：② 只读核验；③ rebuild 重注册 actions、重建 public/ 静态表（顺带解配图 boot 缓存坑，见下）。

## ⚠️ 生产相关配置（rebuild 才生效，构建期读）

- **`bodySizeLimit: "8MB"`**（`next.config.ts`，单图 5MB → base64 6.67MB；2026-12-10 已调）——
  本次未变，但 rebuild 时一并带上；**需配合 nginx `client_max_body_size ≥ 27m`**（4 图全载 26.7MB）。
- **`allowedDevOrigins: ["127.0.0.1","localhost"]`**（V2 收尾 D21）——**dev-only**，Turbopack dev HMR
  `/_next/*` 跨源拦截用；生产同源不受影响，可留。
- **`serverActions.allowedOrigins: ["aion2.30cm.tech","*.30cm.tech"]`** —— 生产 CSRF 信任域，已含。

## ⚠️ 配图服务坑（沿用 2026-12-10 结论，本次 rebuild 顺带解）

`next start` 启动那一刻扫 `public/` 建静态路由表；**运行期新增文件不在表里 → 404**，重启前不生效。
- **即时**：rebuild + restart（本包 ③）→ 缓存重建，boot 前已有的图即服务。
- **根治（推荐）**：nginx 直出 `/uploads`（`location ^~ /uploads/ { alias …/public/uploads/; }`），
  与 Next 重启解耦；配合目录 `o+x`（`chmod o+x /root` 等断点级）+ `o+r`，详见 2026-12-10 README。

## 验证（升级后自检）

```bash
# 页面可达（◐ PPR，流式）
curl -s -o /dev/null -w "%{http_code}\n" https://aion2.30cm.tech/weibo      # 200
curl -s -o /dev/null -w "%{http_code}\n" https://aion2.30cm.tech/weibo/[id] # 200（任一帖）

# 互动写路径（登录态 cookie；或浏览器实测）
#   点赞 toggle、评论提交、转发提交、feed「加载更多」追加（不翻页、不清空、到底按钮消失）
```

人工验收点：
1. feed 卡片底栏**单行**（点赞/评论/转发不重复两行；`b533048`）。
2. 点赞/评论/转发即时回填，刷新后服务端数据覆盖（V2 乐观更新）。
3. feed 内联评论预览（每帖最新 ≤3 条，「共 N 条」进详情；V2.5）。
4. 「加载更多」= **追加**到现有 feed 后面（原 feed 保留、新帖在末尾、到底按钮消失；V2.5b）。
5. `/weibo/[id]` 详情页可达（原博摘要 + 评论列表；V2）。