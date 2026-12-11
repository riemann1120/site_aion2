# 部署包 · 2026-12-12 — 微博 V2→V3 / D24（含 schema 变更：`user_info.vblog_id`）

> 每次部署新建一个 `scripts/deploy/<date>/` 子文件夹隔离；本包只含本次部署所需。
> 对应提交链（生产基线 `efd87bc` = 2026-12-10 九表迁移之后）：
> `01c7d35`（V2 互动）→ `6a1fb97`（V2.5 评论预览）→ `6255859`（V2 收尾 D21/D22）→
> `b533048`（双底栏）→ `0610fa8`（V2.5b 追加式加载更多）→ `513cea0`/`7fc24e5`（V2.5c 即时更新 feed D23）→
> `34eecff`（**V3 关注 + 个人主页 + 话题页**）→ `9dcf871`/`2711311`（V3 修复）→ `fdeacb6`（**D24 vblog_id 路由标识**）。
>
> **⚠️ 本次有 schema 变更**（与 2026-12-11 零 schema 不同）：`user_info.vblog_id`（D24）。
> 须先跑 `npm run migrate:0002`（幂等）再 rebuild。

## 内容

| 文件 | 说明 |
|---|---|
| `README.md` | 本文件（升级说明 + 运行步骤）。 |
| `verify-prod.ts` | **回读核验脚本**（自包含、幂等、只读）：9 张 `vblog_*` 表 + V2/V3 依赖列 + **D24 `user_info.vblog_id`（NOT NULL + `uk_vblog_id` + 回填完整）** + 唯一约束。不写库。 |

## 范围（相对生产基线 `efd87bc`）

| 块 | 提交 | 内容 |
|---|---|---|
| **V2 互动闭环** | `01c7d35` | `toggleLikeAction`/`createCommentAction`/`createRepostAction` + `ActionBar` + `CommentList` + `/weibo/[id]` 详情页 + `types.ts` 迁出。 |
| **V2.5 评论预览** | `6a1fb97` | feed 内联评论预览（`hydratePosts` withComments）+ `CommentPreview` + `PostCardFooter`。 |
| **V2 收尾** | `6255859` | `allowedDevOrigins`（dev-only）+ 游标 off-by-one。 |
| **双底栏修复** | `b533048` | PostCard 去重复 ActionBar。 |
| **V2.5b 追加式加载更多** | `0610fa8` | FeedList "use client" + `loadMoreAction` + 游标严格小于。 |
| **V2.5c 即时更新 feed** | `513cea0`/`7fc24e5` | 转发/发帖即时插顶（`createRepostAction`/`createPostAction` 返完整行 → `onReposted`/`onCreated` → FeedList prepend）+ `RepostButton` 计数。 |
| **V3 关注 + 主页 + 话题** | `34eecff` | `toggleFollowAction` + `FollowButton`/`FollowListClient`/`UserProfileCard` + `/u/<id>`、`/u/<id>/follow`、`/u/<id>/follower` + `/topic/<slug>`（`getTopicPosts`）+ DAL `toggleFollow`/`getFollowList`/`getFollowerList`/`getUserProfile` 完整版 + Nav「我的主页/我的粉丝」。 |
| **V3 修复** | `9dcf871`/`2711311` | FeedList 加载更多闭包序列化 + 话题页标题双井号；退出登录回退微博主页 + 关注/粉丝列表登录守卫。 |
| **D24 vblog_id** | `fdeacb6` | `user_info.vblog_id`（varchar(16) NOT NULL UNIQUE）+ `/u/<vblogId>` 路由（段名 `[username]`→`[vblogId]`）+ DAL/链接全切 vblog_id + `generateVblogId` + 迁移 `0002`。 |

**新增 server actions（需 rebuild 注册）**：`toggleLikeAction`、`createCommentAction`、`createRepostAction`、`loadMoreAction`、`toggleFollowAction`、`loadMoreFollowAction`、`loadMoreUserPostsAction`、`loadMoreTopicPostsAction`。

## ⚠️ Schema 变更（本次唯一）= `0002_vblog_id`

- `user_info` 加列 `vblog_id varchar(16) NOT NULL UNIQUE`（`uk_vblog_id`）。
- **注册路径已自动生成**（`createUserRecord` → `generateVblogId`）；本迁移只回填**存量**用户随机串。
- 迁移脚本 `scripts/migrate-0002-vblog-id.ts`（`npm run migrate:0002`）= 幂等：
  ADD COLUMN（nullable，若不存在）→ 回填 NULL 行（随机 base64url，UNIQUE 碰撞重试）→ MODIFY NOT NULL → CREATE UNIQUE `uk_vblog_id`（若不存在）→ 校验（rows = distinct、无空值）。
- **dev 已实演**：6 用户回填、6 distinct、0 empty、重跑幂等 ✓。生产首跑会 ADD + 回填存量 + NOT NULL + UNIQUE。
- `.sql` 存档 = `src/lib/db/migrations/0002_vblog_id.sql`（DDL；回填由脚本生成 base64url，SQL 不便做）。

## 运行（生产机，仓库根目录）

```bash
# 前提：.env.local 已指向生产库（DATABASE_URL=mysql://…/db_aion2_prod）
# 前提：2026-12-10 九表迁移已跑过（migrate:weibo）—— 九表基线已含。

# ① 拉代码
git pull   # → main（含本包提交链，HEAD = fdeacb6）

# ② （建议）回读核验：升级前看 D24 是否缺（应报缺 vblog_id）；升级后复核应全 ✓（只读，不写库）
npx tsx scripts/deploy/2026-12-12/verify-prod.ts
#   （脚本自加载仓库根 .env.local；亦可 node --env-file=.env.local --import tsx …）

# ③ D24 schema 迁移（本次唯一 schema 变更；幂等，可重跑）
npm run migrate:0002
#   期望尾行：rows=N distinct_vblog_id=N empty=0 → ✓ 0002 OK

# ④ （可选）迁移后复核：D24 vblog_id 列/索引/回填应全 ✓
npx tsx scripts/deploy/2026-12-12/verify-prod.ts

# ⑤ 重建 + 重启（新 actions 注册 + /u/<vblogId>、/topic/<slug> 路由构建期生效；顺带解配图 boot 缓存坑）
npm run build
pm2 restart <app>   # 或 systemctl restart <unit>
```

幂等可重跑：②④ 只读核验；③ migrate:0002（列/索引存在即跳过、只回填 NULL 行）；⑤ rebuild 重注册 actions、重建 public/ 静态表。

## ⚠️ 生产相关配置（rebuild 才生效，构建期读）

- **`bodySizeLimit: "8MB"`**（`next.config.ts`，单图 5MB → base64 6.67MB；2026-12-10 已调）—— 本次未变，rebuild 一并带上；**配合 nginx `client_max_body_size ≥ 27m`**。
- **`serverActions.allowedOrigins: ["aion2.30cm.tech","*.30cm.tech"]`** —— 生产 CSRF 信任域，已含。
- **`allowedDevOrigins`**（V2 收尾 D21）—— dev-only，生产同源不受影响，可留。

## ⚠️ 配图服务坑（沿用 2026-12-10/11 结论，本次 rebuild 顺带解）

`next start` 启动那一刻扫 `public/` 建静态路由表；**运行期新增文件不在表里 → 404**，重启前不生效。
- **即时**：rebuild + restart（本包 ⑤）→ 缓存重建。
- **根治（推荐）**：nginx 直出 `/uploads`（`location ^~ /uploads/ { alias …/public/uploads/; }`），与 Next 重启解耦；详见 2026-12-10 README。

## 验证（升级后自检）

```bash
# 页面可达（◐ PPR，流式）
curl -s -o /dev/null -w "%{http_code}\n" https://aion2.30cm.tech/weibo            # 200
curl -s -o /dev/null -w "%{http_code}\n" https://aion2.30cm.tech/weibo/<id>       # 200（任一帖）
curl -s -o /dev/null -w "%{http_code}\n" https://aion2.30cm.tech/u/<vblogId>      # 200（个人主页）
curl -s -o /dev/null -w "%{http_code}\n" https://aion2.30cm.tech/topic/<slug>     # 200（话题页）
```

人工验收点：
1. **个人主页 `/u/<vblogId>`**：`<h1>` 显 username（非 vblogId）；关注/粉丝链接 `/u/<vblogId>/follow|/follower`；计数行「微博 N · 关注 N · 粉丝 N」准确。
2. **关注闭环**：关注 → feed 出现其微博；取关撤销；计数 ±1 即时（FollowButton 乐观）。
3. **关注/粉丝列表**：登录态可见；未登录 → 「登录后可见」守卫；「← 主页」回 `/u/<vblogId>`。
4. **话题页 `/topic/<slug>`**：`#词#` → 话题页，列表 + 「加载更多」追加。
5. **@提及**：`@username` → href `/u/<vblogId>`（文字仍显 username）；未解析提及回退纯文本。
6. **退出登录**：回退微博主页（`/weibo`），个人页不残留。
7. feed 卡片底栏单行、点赞/评论/转发即时回填、内联评论预览、加载更多追加（V2/V2.5，沿用前包验收）。