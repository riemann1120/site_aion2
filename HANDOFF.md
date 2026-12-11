# 交接文档 — site_aion2（微博系统 V3 + D24 → V4）

> **日期**：2026-12-13 · **分支**：`main`（领先 `atom/main`，待用户 push）· **HEAD**：`f82240d`（V4 + 部署包 + 文档收口，生产已部署）
> **受众**：新会话编码 agent / 接手开发者。技术记录（md）。
> **SSOT**：全站 = `plan.md` · 用户系统 = `user_system.md` · 微博系统 = `vblog_system.md`（本文不重复其细节，只给锚点与现状）。

---

## 一、当前状态（一句话）

微博系统 **V0–V4 完成（搜索 /search + 软删 deletePostAction）**，**生产已部署**（aion2.30cm.tech，含 V4；V3+D24 基线）。
`main` = `f82240d`（V4 + 部署包 `scripts/deploy/2026-12-13/`（零 schema）+ 文档收口，生产已部署）。**本阶段告一段落；余量 = V4 视觉/a11y + U3/U4/Q8。**

- `origin/main`（GitHub）落后 atom —— 用户主推 atom（`https://atomgit.com/Think4Nothing/site_aion2`），origin 备用；**push 由用户自执行**。
- 生产 = `aion2.30cm.tech`（nginx/1.24 Ubuntu，`next start`，DB `db_aion2_prod`）；生产基线 = `efd87bc`（九表迁移）。**V4 已部署（2026-12-13，部署包 `scripts/deploy/2026-12-13/`，零 schema：git pull + verify + rebuild + restart，用户执行完成）**；上次 = `2026-12-12`（V2→V3/D24，含 schema 0002）。
- **dev DB** = `db_aion2_platform`（`.env.local`，`db_aion2_user`，空 pepper）；live 微博基线 = 19（用户真实测试帖，勿清）。`user_info.vblog_id` NOT NULL UNIQUE，6 用户已回填（dev + prod）。

---

## 二、提交链（V3 + D24 全程，`main` 上；生产基线 `efd87bc` 之后）

```
01c7d35  V2（分叉 vblog-v2）互动闭环：toggleLike/createComment/createRepost + ActionBar + CommentList + /weibo/[id] 详情页；types.ts 迁出；smoke S9（74✓）
6a1fb97  V2.5 feed 内联评论预览：hydratePosts withComments + CommentPreview + PostCardFooter + viewerUsername 链
6255859  V2 收尾：next.config allowedDevOrigins（D21）+ getFeed/getReposts 游标 off-by-one（D22）
b533048  V2.5 修复：feed 卡片双底栏（去 PostCard L110 重复 ActionBar）
0610fa8  V2.5b「加载更多」改追加式 + 游标统一严格小于 id<cursor（D22 修订）
513cea0  V2.5c 转发即时更新 feed（D23）：createRepostAction 返完整转发行 → onReposted 插顶
7fc24e5  V2.5c 发帖即时更新 feed（D23）：createPostAction 返完整原创行 → Composer onCreated → WeiboBoard 桥插顶；FeedList 改 forwardRef
5abf85e  doc：HANDOFF（V2 收尾 → V3 起点）
34eecff  微博 V3（分叉 feat/weibo-v3）：关注 + 个人主页 + 话题页；toggleFollow + FollowButton/FollowListClient/UserProfileCard + /u/、/topic/ + smoke S10（92✓）
9dcf871  V3 修复：FeedList 加载更多闭包序列化 + 话题页标题双井号
2711311  V3 修复：退出登录回退微博主页（/weibo）+ 关注/粉丝列表登录守卫（防信息泄漏）
fdeacb6  D24 vblog_id：/u/<vblogId> 路由标识（user_info.vblog_id NOT NULL UNIQUE + 迁移 0002；DAL/链接全切）
dbfa4d0  部署包 scripts/deploy/2026-12-12（V2→V3/D24 生产升级，含 schema 0002）
53815a5  部署包修复：verify-prod.ts 自加载 .env.local（裸 npx tsx 可跑）
597b4ed  doc：交接文档（V3+D24 收尾 → V4 起点）
8ca5601  doc：交接文档（V4 现状同步：搜索+软删已实现未提交，smoke 107✓）
77b3bdf  微博 V4：搜索（/search?q= LIKE）+ 软删（deletePostAction）；V4.1 instant=false 首访修复 + SearchClient key；smoke S11（107✓）
（部署包 scripts/deploy/2026-12-13：V4 生产升级，零 schema）← HEAD（最新提交）
```

分叉分支 `vblog-v2`（`6255859`）、`feat/weibo-v3`（`fdeacb6`）均已 fast-forward 合回 main，可留作参考或删除。

---

## 三、架构地图（微博系统）

### 数据层（9 表 `vblog_*` + user_info.vblog_id，dev/prod 均已迁移 ✓）

`vblog_post`（19 列，含 visibility/like_count/repost_count/comment_count/repost_of_id 自引用/软删 deleted_at）·
`vblog_post_image` · `vblog_post_like`（uk_like）· `vblog_comment`（reply_to_comment_id NULL 预留楼中楼）·
`vblog_post_topic`（UNIQUE post+topic）· `vblog_mention`（UNIQUE post+mentioned，存 user_id）·
`vblog_user_follow`（uk_follow）· `vblog_user_follow_stat`（follow_count/follower_count）· `vblog_topic`（UNIQUE slug）。
**+ `user_info.vblog_id`**（varchar(16) NOT NULL UNIQUE，`uk_vblog_id`，D24）—— 唯一一处 vblog 落在 user_info 的列（路由标识；其余 vblog 数据仍全在 vblog_ 表，D11/D16 原则不变）。

- schema：`src/lib/db/schema.ts`（`vblogUserFollow`、`vblogUserFollowStat`、`userInfo.vblogId`、`SessionUser.vblogId`）。
- 迁移：`0000_u2f` / `0001_boring_chamber`（九表）/ **`0002_vblog_id`**（vblog_id；执行器 `scripts/migrate-0002-vblog-id.ts` = `npm run migrate:0002`，幂等）。

### DAL（`src/lib/weibo/dal.ts`，`"use server"`）

`getFeed`（全站 public 流，`id<cursor`，hydrate）· `getPost(id, viewer)` · `getUserProfile(vblogId, viewer)`（**完整版**：isFollowing + stats{postCount,followCount,followerCount}）·
`toggleFollow(followerId, followeeId)`（uk_follow toggle；ER_DUP_ENTRY 幂等；follow_count/follower_count GREATEST）·
`getFollowList` / `getFollowerList`（游标 id<cursor，每页 20，hydrate 头像/用户名/简介/isFollowing）·
`createPost` · `createComment` · `toggleLike` · `createRepost` · `getComments` · `getReposts` · `getTopicPosts`（话题页）·
`searchPosts`（LIKE，S2 可见性门）· `searchUsers`（username LIKE）· `deletePost`（软删，author-only，原博转发数回补）。

### Server Actions（`src/app/actions/weibo.ts`，`"use server"`）

`createPostAction` · `toggleLikeAction` · `createCommentAction` · `createRepostAction` · `loadMoreAction` ·
`toggleFollowAction` · `loadMoreFollowAction` · `loadMoreUserPostsAction` · `loadMoreTopicPostsAction` ·
`deletePostAction` · `searchPostsAction` · `loadMoreSearchAction` · `searchUsersAction` · `loadMoreSearchUsersAction`。

### 类型（`src/lib/weibo/types.ts`）

`FeedPost` · `FeedPostMention`（@提及 hydrate，带 vblogId）· `CreatePostResult{ok,id,post?}` · `CreateRepostResult{ok,id,post?}` ·
`UserProfile`（isFollowing + stats）· `FollowUserItem`（关注/粉丝列表项）。单一源在 types.ts（「use server」只导 async，TS71011）。

### 组件（`src/components/weibo/`）

`Composer`（onCreated）· `FeedList`（**forwardRef**，`FeedListHandle.prepend`，本地 posts state，加载更多/转发/发帖即时插顶）·
`WeiboBoard`（客户端桥，串 Composer+FeedList，持 feedRef）· `PostCard`（`mentionVblogIds` helper → PostBody）· `PostCardFooter` · `ActionBar`（乐观）·
`PostBody`（@/# 高亮；`mentionVblogIds` prop：@username href=`/u/<vblogId>`，未解析回退纯 span；#词# → `/topic/<slug>`）· `PostImages` · `CommentPreview` · `CommentList` ·
`FollowButton`（乐观 toggle，未登录置灰）· `FollowListClient`（关注/粉丝列表，追加式）· `UserProfileCard`（头像/用户名/简介 + 计数行 + [关注/已关注]）。

### 页面（App Router）

`/weibo`（feed，◐ PPR）· `/weibo/[id]`（详情，◐ PPR）· **`/u/[vblogId]`**（个人主页，公开，◐ PPR）· **`/u/[vblogId]/[kind]`**（kind=follow|follower，登录守卫「登录后可见」，◐ PPR）· **`/topic/[slug]`**（话题页，◐ PPR）· **`/search?q=`**（搜索，tab=post/user，◐ PPR，V4 未提交）。
V4 剩：视觉/a11y；`deletePostAction`（软删）已建（未提交）。

### 路由标识（D24，关键）

- `/u/<vblogId>` —— `vblog_id` = 不透明随机串（`randomBytes(8).base64url`，11 字符 `[A-Za-z0-9_-]`，永久不可变）。
- 数字 id = 内部主键（FK/JOIN/计数）；username = 纯显示（全局唯一约束只为防误解，不作路由）。
- 页面 `vblog_id → user_id`（查 `vblog_id` 列）→ 走现有逻辑。@提及：`vblog_mention` 存 user_id，hydrate 查 vblog_id 供 href。

### 常量（`src/lib/weibo/constants.ts`）

`POST_MAX_CHARS=200` · `POST_MAX_IMAGES=4` · `FEED_PAGE_SIZE=20` · `FEED_COMMENT_PREVIEW=3` · `COMMENT_MAX_CHARS=1000` ·
`IMAGE_MAX_BYTES=5MB` · `TOPIC_LEN_MIN=4`/`TOPIC_LEN_MAX=32` · `UPLOAD_ROOT="public/uploads"` · `SERVER_ACTION_BODY_LIMIT`（next.config `bodySizeLimit="8MB"`）。

---

## 四、关键模式与坑（V4 必读）

### 4.1 「即时更新 feed」模式（V2.5c，D23）

`FeedList` 是 `"use client"`，`posts` 在本地 `useState` —— `router.refresh()`/`updateTag` 重取 RSC payload **不回填本地 state**。
故「发帖/转发后要立即见」走**乐观插入**：action 成功 → `getPost` 取完整行随 `{ok,id,post}` 回客户端 → `onCreated`/`onReposted` 上抛 → `FeedList.prepend`（forwardRef imperative handle，按 id 去重插顶）。
- **WeiboBoard 客户端桥**：Composer 与 FeedList 是两个独立 Suspense 槽（无共享父 client 边界）→ 桥持 `feedRef`。
- **lint `react-hooks/set-state-in-effect`**：禁 effect 内直接 setState → 用 `forwardRef`+`useImperativeHandle`（`prepend`）而非「prop + useEffect」。新增跨组件状态推送沿用此模式。
- **闭包序列化坑（`9dcf871`）**：「加载更多」action 若捕获 stale cursor/页 → 追加错页；cursor 须随最新 state。

### 4.2 游标语义（D22 修订）

feed/列表游标 = **严格小于 `id < cursor`**（cursor = 上页末条 id，天然不含本条）；`nextCursor` 仅 hasMore 时非空（到底 → null → 按钮消失）。`getComments` 例外（id ASC，`id > cursor`）。

### 4.3 登录守卫与退出（V3，`2711311`）

- **退出登录**：UserMenu 退出 → `router.push("/weibo")`（回退微博主页，个人页不残留）。
- **关注/粉丝列表守卫**：`/u/<vblogId>/follow|/follower` 未登录 → 「登录后可见」（页级，防信息泄漏）。**注**：U3 proxy.ts matcher 守卫仍未做（现靠页级判断，见 §五）。

### 4.4 headless harness 探针坑（验证用）

- **rAF 饥饿**：headless 后台标签 rAF 饥饿 → Suspense `$RC` 不跑（内容卡 hidden 容器、计数恒 0、按钮假死）。修 = `addScriptToEvaluateOnNewDocument`（rAF→setTimeout）+ **reload**。
- **session cookie**：探针登录态 → ioredis `setex session:{sid} <userId> EX 604800` + `Network.setCookie`（`aion2_session`）。脚本 `scripts/_probe_*.mjs`（gitignore），跑完即删，`--env-file=.env.local`。
- **DB 表名** = `vblog_post`（单数）。**验证链**：`npx tsc --noEmit` → `npm run lint`（0/0）→ `npm run build`（绿，◐ PPR）→ 浏览器全流程（390+1440）。

### 4.5 其他既有坑（memory 有档）

- `write_file`/`patch` 内引号密钥形字面量可能被脱敏成 `***`（全角幸存）→ 写后验 codepoint。
- **Next 16.5 生产坑**：`next start` boot 扫 `public/`，运行期新增文件（`public/uploads/`）→ 404 直到重启。修 = 重启，或 nginx 直出 `/uploads`（`location ^~ /uploads/ { alias …; }`，根治）。
- Turbopack dev：`allowedDevOrigins=["127.0.0.1","localhost"]`（HMR `/_next/*` 跨源拦截 → client 不执行）。
- 生产 Server Actions CSRF：`allowedOrigins=["aion2.30cm.tech","*.30cm.tech"]`。
- **部署脚本 env 坑（`53815a5`）**：`npx tsx` 不自动读 `.env.local`（惯例 `node --env-file=.env.local --import tsx`）。`verify-prod.ts` 已自加载 `.env.local`（DATABASE_URL 缺席时从仓库根解析）；**须在仓库根（process.cwd()）跑**。

---

## 五、V4 起点与范围（搜索 + deletePost + 视觉；及 U3/U4 余量）

**SSOT 锚点**：`vblog_system.md` §一（F1–F11）、§三（D11–D24）、§六（页面设计 6.5/6.6）、§八（V4 行 + 8.1 验收门）、§十二（D24）、§十三（进度）。

### 5.1 V4 交付物（`vblog_system.md` §八 V4 行）

| 任务 | 说明 | 状态 |
|---|---|---|
| `/search?q=` | 搜索页（MVP LIKE）：`searchPosts`（content LIKE，S2 可见性门 + S3 软删过滤）/ `searchUsers`（username LIKE，游标 id DESC，Q2）；`tab=post\|user`；SearchClient URL 驱动。 | ✓ **V4（77b3bdf）** |
| `deletePostAction` | 软删（`deleted_at`）：author-only（DAL `deletePost` 复验 userId）；D7 软删防级联（计数列保留）；S3 软删过滤。 | ✓ **V4（77b3bdf）** |
| smoke S11 | deletePost（软删/幂等/计数保留/not-author）+ searchPosts/searchUsers（LIKE/S2/S3/Q2 游标）回读。 | ✓ **107✓** |
| V4.1 首访修复 | `/search` `instant=false` + searchParams 顶层 await（脱离 PPR 流式槽，首访完整 HTML）；SearchClient `key={q\|tab}`（push 重挂载）。 | ✓ **V4（77b3bdf）** |
| 视觉 / a11y 收尾 | 390/360/1440 视觉；`docs/` 截图基线；a11y（焦点/对比度/aria）。 | ○ 待 |

> `/topic/<slug>` 已随 V3 提前建（`getTopicPosts`）。**V4 搜索/软删/smoke S11 已交付并合入 main（`77b3bdf`）；smoke 107✓ / tsc 0 / lint 0e / build 绿（`/search` = `ƒ` 动态，V4.1 instant=false）。剩：视觉/a11y（390/360/1440 + `docs/` 基线）+ U3/U4。**

### 5.2 U3/U4/Q8 余量（D19/D20，非阻塞）

- **U3 = `src/proxy.ts` 登录守卫（待做）**：现状**无 proxy.ts、无 middleware**。`/u/*/follow|/follower` 现靠**页级**「登录后可见」判断（`2711311`），功能正确但非 proxy 乐观守卫。matcher 覆盖 `/weibo/*`、`/u/*/follow`、`/u/*/follower`；未登录 → `/login?next=`（深链回跳）。授权 = proxy 乐观（cookie 存在性）+ action/DAL 内复验（Redis GET + status='active'）。
- **U4 = `UserProvider`（待做）**：现状无 `src/components/user/`；Nav 两态 + UserMenu 已做（U2c）。Provider/基线核查待。
- **Q8 Nav 提升 layout（现状 per-page）**：Nav 挂各 page.tsx（HomeNav Suspense），未提升到 layout.tsx。V4 一并处理。
- **会话读侧已就位**：`getSessionUserId()`（`src/lib/auth/session.ts`）——页面读会话靠它，不阻塞。

### 5.3 V4 状态与剩余

**已交付（main = `f82240d`，绿；生产已部署）**：`deletePostAction`（软删）+ `/search?q=`（searchPosts/searchUsers，tab=post/user，SearchClient，V4.1 instant=false 首访修复）+ smoke S11 → smoke **107✓** / tsc 0 / lint 0e / build 绿（`/search` = `ƒ` 动态）。部署包 = `scripts/deploy/2026-12-13/`（零 schema，2026-12-13 用户执行部署完成）。
**剩余**：视觉/a11y（390/360/1440 + `docs/` 基线）→（可选）U3 proxy.ts 守卫（页级守卫升级为 proxy 乐观守卫）。

**验收门**（§8.1）：lint 0/0 · tsc 0 · build 绿（`/weibo` ◐ PPR）· smoke（S7–S10 扩展：搜索/软删回读）· 浏览器全流程（390+1440）· console `[weibo]` payload/result。

---

## 六、遗留小项（非阻塞，V4 可一并处理）

1. **详情页正文 `PostCard` 未接 `onReposted`**：`/weibo/[id]` 详情页转发该帖时，转发行不即时插顶（同 4.1 根因；主页发帖/转发已修，详情页转发行是独立列表）。
2. **`RepostButton` 原博计数渲染孤岛**：`FeedList.onReposted` 数据层给原博 repost +1，但 feed 内原博卡 RepostButton 本地 count state 无 render-sync effect → 该 +1 在重挂载/refresh 前不可见（数据层已对齐）。低优先。
3. **`src/app/actions/weibo.ts` 头注**：getFollowList/getFollowerList/toggleFollowAction 注释仍写 `/u/<username>`（cosmetic，应作 `/u/<vblogId>`）。
4. **`origin/main`（GitHub）落后 atom**：用户主推 atom；如需同步 origin，`git push origin main`（用户自定）。

---

## 七、常用命令

```bash
# 验证链
npx tsc --noEmit && npm run lint && npm run build
npm run smoke                      # = node --env-file=.env.local --import tsx scripts/smoke.ts（S7–S11，107✓）
# dev
npm run dev                        # http://127.0.0.1:3000/weibo（allowedDevOrigins=127.0.0.1/localhost）
# 迁移（幂等）
npm run migrate:0002               # D24 user_info.vblog_id（ADD→回填→NOT NULL→UNIQUE）
# DB（dev = db_aion2_platform）
node --env-file=.env.local scripts/<probe>.mjs   # 探针脚本，跑完即删
# git
git log --oneline -12 ; git status --short
git rev-list --count atom/main..main            # = 0 即已 push
```

---

## 八、交接清单（接手者核对）

- [ ] `main` = `f82240d`（V4 + 部署包 + 文档，生产已部署），领先 `atom/main`（用户自 push）
- [ ] `npx tsc --noEmit` / `npm run lint`（0e）/ `npm run build` 绿（`/weibo`、`/u/[vblogId]`、`/topic/[slug]`、`/search` = `ƒ` 动态）
- [ ] `npm run smoke` = 107 ✓（S7–S11；S10 关注/主页/话题 + S11 软删/搜索）
- [ ] 9 表 vblog_*（dev `db_aion2_platform` + prod `db_aion2_prod`）均已迁移；**+ `user_info.vblog_id` NOT NULL UNIQUE（dev+prod，16 用户回填）**
- [ ] dev live 微博 = 19（用户真实帖，勿清探针）
- [ ] 生产已部署（aion2.30cm.tech，含 0002）；**V4 已部署（2026-12-13，部署包 `scripts/deploy/2026-12-13/`，零 schema，用户执行完成）**
- [ ] 读 `vblog_system.md` §三（决策）/§八（分阶段）/§十二（D21–D24）/§十三（进度）
- [ ] V4 余量：视觉/a11y（390/360/1440 + `docs/` 基线）；U3 proxy.ts / U4 UserProvider / Q8 Nav-in-layout
- [ ] 路由标识 = `/u/<vblogId>`（D24，vblog_id 不透明随机串，永久不可变；username 纯显示，数字 id 内部主键）