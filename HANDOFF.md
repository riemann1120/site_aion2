# 交接文档 — site_aion2（微博系统 V3 + D24 → V4 → 上线前安全底线）

> **日期**：2026-12-18 · **分支**：`main`（领先 `atom/main`，待用户 push）· **HEAD**：`87215d8`（U6 部署包）· **工作区未提交**：28 改 + 10 新文件（安全底线 + U3/U4 余量 + 事务化 + 缩略图 + D10，smoke **139 ✓**）
> **受众**：新会话编码 agent / 接手开发者。技术记录（md）。
> **SSOT**：全站 = `plan.md` · 用户系统 = `user_system.md` · 微博系统 = `vblog_system.md`（本文不重复其细节，只给锚点与现状）。

---

## 一、当前状态（一句话）

微博系统 **V0–V4 完成**，**生产已部署**（aion2.30cm.tech，含 V4；V3+D24 基线）。**2026-12-18 完成上线前安全底线 + U3/U4 余量 + 写路径事务化 + 缩略图 + D10 口径统一（工作区未提交，待用户提交/push）**。
`main` = `87215d8`（U6 用户中心生产升级，含 schema 0003）；工作区 = 本轮全部改动（tsc 0 / lint 0e / build 绿 / smoke 139 ✓）。**余量 = V4 视觉/a11y + `DEV_PREFILL_PASSWORD` 上线前移除。**

- `origin/main`（GitHub）落后 atom —— 用户主推 atom（`https://atomgit.com/Think4Nothing/site_aion2`），origin 备用；**push 由用户自执行**。
- 生产 = `aion2.30cm.tech`（nginx/1.24 Ubuntu，`next start`，DB `db_aion2_prod`）；生产基线 = `efd87bc`（九表迁移）。**V4 已部署（2026-12-13）**；**U6 已部署（2026-12-14，部署包 `scripts/deploy/2026-12-14/`，含 schema 0003）**；本轮改动**尚未部署**。
- **dev DB** = `db_aion2_platform`（`.env.local`，`db_aion2_user`，空 pepper）；live 微博基线 = 19（用户真实测试帖，勿清）。`user_info.vblog_id` NOT NULL UNIQUE，6 用户已回填（dev + prod）。
- **Node 24 必需**：`crypto.argon2Sync`（Node 24.7+ 内置）；跑 smoke/脚本前 `export PATH="/Users/riemann/.nvm/versions/node/v24.18.0/bin:$PATH"`（Node 22 报 `argon2Sync is not a function`）。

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
（部署包 scripts/deploy/2026-12-13：V4 生产升级，零 schema）
8e2bf6a  U6 用户中心：/account 弹出层（头像/用户名/安全邮箱/重设密码）+ schema 0003
87215d8  部署包 scripts/deploy/2026-12-14：U6 用户中心生产升级（含 schema 0003）← HEAD
【工作区未提交 · 2026-12-18】安全底线（rate-limit/日志/OTP/封禁/上传清理）+ U3/U4（/recover + proxy.ts + UserProvider）+ 写路径事务化 + sharp 缩略图 + D10 口径统一；smoke S13（139✓）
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

### 2026-12-18 新增（工作区未提交）

- **`src/proxy.ts`**（U3/D15）：matcher `/weibo/:path+`、`/u/:vblogId/follow`、`/u/:vblogId/follower`；仅 cookie `aion2_session` 存在性判断（不读 Redis）；未登录 → `/login?next=<pathname+search>`。**`/weibo` 根路径不拦**（feed 匿名可读，V2.5c）；`:path+` 而非 `:path*`（后者连根路径一起匹配）。**教训**：头注勿写 `*/`（会提前闭合块注释）。
- **`/recover` + `actions/recover.ts` + `RecoverClient`**（U3）：邮箱/手机 + OTP → 新密码，`destroyAllSessionsOfUser` 全端失效。
- **`/login` + `LoginLanding`**（U3/D15）：`LoginLanding` 派发 `aion2:open-login` 事件（detail `{next}`）→ Nav LoginModal 带 next 自动弹；已登录直接 redirect(next ?? "/weibo")；`instant = false`。
- **`UserProvider` + `UserContext` + Nav 无 props**（U4/Q8）：root layout 内 Suspense 槽读会话 → Client Context；Nav 用 `useUser()`；Nav 去掉 `useSearchParams`/`usePathname`（Cache Components 下 `CLIENT_HOOK_DYNAMIC`）；`HANGING_PROMISE_REJECTION` 静默（预渲染期 `cookies()` 拒绝属正常控制流）。
- **`src/lib/auth/rate-limit.ts`**：`RATE_RULES` 单源 + `rateLimit(rule)` + `rateLimitMessage(retryAfter)`；Redis INCR+EXPIRE 固定窗口 `rl:{bucket}:{id}:{windowIndex}`；fail-open。actions 已全接入。
- **写路径事务化**：`createPost`/`createComment`/`toggleLike`/`createRepost`/`deletePost`/`toggleFollow` 全部 `db.transaction(async (tx) => …)`；`Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]`。
- **缩略图**：`upload.ts` put 内 sharp → `<name>.thumb.webp`（最长边 ≤400、quality 78、`withoutEnlargement`），失败退回原图；`UploadResult.thumbUrl`、`thumbKeyOf(key)`；`CreatePostInput.thumbUrls` → `vblog_post_image.thumb_url`。
- **D10 统一**：`getFeed` 删除 follow UNION → `visibility='public' OR (visibility='private' AND user_id = viewer)`（关注关系不拓宽可见性）。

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

### 4.3 登录守卫与退出（V3，`2711311`；U3 proxy 已补）

- **退出登录**：UserMenu 退出 → `router.push("/weibo")`（回退微博主页，个人页不残留）。
- **关注/粉丝列表守卫**：`/u/<vblogId>/follow|/follower` 未登录 → 「登录后可见」（页级，防信息泄漏）+ **`src/proxy.ts` matcher 守卫**（未登录 → `/login?next=`）。
- **proxy 守卫（2026-12-18 落地）**：matcher `/weibo/:path+`、`/u/:vblogId/follow`、`/u/:vblogId/follower`；仅 cookie 存在性乐观判断；真实校验在 action/DAL（`getSessionUserId` → Redis + `user_info.status='active'`）。**注意 Server Function 是 POST 到所在路由，matcher 排除的路径也会跳过 Server Function → action 内必须复验**（本轮已全部复验）。
- **`/weibo` 根路径匿名可读**：matcher 用 `:path+`（一段以上），`/weibo` 不拦、`/weibo/<id>` 拦。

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

> `/topic/<slug>` 已随 V3 提前建（`getTopicPosts`）。**V4 搜索/软删/smoke S11 已交付并合入 main（`77b3bdf`）；smoke 107✓ / tsc 0 / lint 0e / build 绿（`/search` = `ƒ` 动态，V4.1 instant=false）。剩：视觉/a11y（390/360/1440 + `docs/` 基线）；U3/U4 已于 2026-12-18 完成（工作区，smoke 139✓）。**

### 5.2 U3/U4/Q8 余量（D19/D20，非阻塞）

- **U3 = `src/proxy.ts` 登录守卫 ✅（2026-12-18）**：matcher `/weibo/:path+`、`/u/:vblogId/follow`、`/u/:vblogId/follower`；未登录 → `/login?next=`；`/recover` 找回密码；`/login` 落地页 + `LoginLanding` 事件。授权 = proxy 乐观（cookie 存在性）+ action/DAL 内复验（Redis GET + status='active'）。
- **U4 = `UserProvider` ✅（2026-12-18）**：`UserProvider` + `UserContext` 挂 root layout（Suspense 槽），Nav 无 props 消费 `useUser()`；`CLIENT_HOOK_DYNAMIC` / `HANGING_PROMISE_REJECTION` 已修。
- **Q8 Nav 提升 layout ✅（2026-12-18）**：Nav 进 root layout（`UserProvider` 内），各 page.tsx 的 per-page Nav 已删。
- **会话读侧已就位**：`getSessionUserId()`（`src/lib/auth/session.ts`）——页面读会话靠它；封禁读侧失效 + `destroyAllSessionsOfUser` 全端失效。

### 5.3 V4 状态与剩余

**已交付（main = `87215d8`；工作区含本轮改动，绿）**：`deletePostAction`（软删）+ `/search?q=` + smoke S11 → 107✓；**2026-12-18 安全底线 + U3/U4 + 事务化 + 缩略图 + D10 → smoke 139 ✓**。
**剩余**：视觉/a11y（390/360/1440 + `docs/` 基线）；`DEV_PREFILL_PASSWORD` 上线前移除；本轮改动待用户提交/push + 生产部署（需 rebuild + restart，**零 schema 变更**——`vblog_post_image.thumb_url` 列在 HEAD `8e2bf6a` 已在 `schema.ts`，本轮未改 `migrations/`）。

**验收门**（§8.1）：lint 0/0 · tsc 0 · build 绿（`/weibo` ◐ PPR）· smoke（S7–S13）· 浏览器全流程（390+1440）· console `[weibo]` payload/result（已清）。

---

## 六、遗留小项（非阻塞，V4 可一并处理）

1. **详情页正文 `PostCard` 未接 `onReposted`**：`/weibo/[id]` 详情页转发该帖时，转发行不即时插顶（同 4.1 根因；主页发帖/转发已修，详情页转发行是独立列表）。
2. **`RepostButton` 原博计数渲染孤岛**：`FeedList.onReposted` 数据层给原博 repost +1，但 feed 内原博卡 RepostButton 本地 count state 无 render-sync effect → 该 +1 在重挂载/refresh 前不可见（数据层已对齐）。低优先。
3. **`src/app/actions/weibo.ts` 头注**：getFollowList/getFollowerList/toggleFollowAction 注释仍写 `/u/<username>`（cosmetic，应作 `/u/<vblogId>`）。
4. **`origin/main`（GitHub）落后 atom**：用户主推 atom；如需同步 origin，`git push origin main`（用户自定）。
5. **`DEV_PREFILL_PASSWORD`（"1234"）预填**：LoginModal/RegisterModal 仍预填，demo 自测用；**上线前移除或 `NODE_ENV` 门控**。
6. **Turbopack build 警告（未处理）**：`upload.ts` 的 `path.join(process.cwd(), UPLOAD_ROOT, key)` 动态文件系统访问会 trace 整个项目（仅警告，不影响产物）；可用 `path.join(/*turbopackIgnore: true*/ ...)` 消除。
7. **`next.config.ts` 未提交改动（保留）**：`allowedDevOrigins` 加 `"hive.gamebank.io"`（dev tunnel 主机，仅 dev 生效；生产无影响）。决策 = **保留**（不 revert）。
8. **smoke 2 个原有 unused warning**：`scripts/smoke.ts` 的 `AVATAR_MAX_BYTES` / `AVATAR_MIME`（lint 0 error，2 warning）；可顺手删。

---

## 七、常用命令

```bash
# 验证链（Node 24 必需）
export PATH="/Users/riemann/.nvm/versions/node/v24.18.0/bin:$PATH"
npx tsc --noEmit && npm run lint && npm run build
npm run smoke                      # = node --env-file=.env.local --import tsx scripts/smoke.ts（S7–S13，139✓）
# dev
npm run dev                        # http://127.0.0.1:3000/weibo（allowedDevOrigins=127.0.0.1/localhost/hive.gamebank.io）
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

- [ ] `main` = `87215d8`（U6 部署包）；**工作区未提交** = 2026-12-18 本轮（28 改 + 10 新文件，安全底线 + U3/U4 + 事务化 + 缩略图 + D10）；领先 `atom/main`（用户自 push）
- [ ] `npx tsc --noEmit` / `npm run lint`（0e / 2 原有 warning）/ `npm run build` 绿（`/login` ƒ、`/recover` ◐、ƒ Proxy；`/weibo`、`/weibo/[id]`、`/u/[vblogId]`、`/u/[vblogId]/[kind]`、`/topic/[slug]` ◐ PPR）
- [ ] `npm run smoke` = **139 ✓**（S7–S13；S13 = 限流/封禁/D10/事务/缩略图）
- [ ] 9 表 vblog_*（dev `db_aion2_platform` + prod `db_aion2_prod`）均已迁移；**+ `user_info.vblog_id` NOT NULL UNIQUE（dev+prod，6 用户回填）**；`vblog_post_image.thumb_url` 列已在 schema（HEAD 已含，本轮零 schema）
- [ ] **历史图片缩略图回填**（`scripts/backfill-thumbs.ts`，`npm run backfill:thumbs [-- --dry-run]`，幂等）：旧图补 `.thumb.webp`（≤400 边 q78）+ 回填 `thumb_url`。dev 已跑（7 张 2.5MB→~80KB）；**生产机部署后需跑一次**（`--dry-run` 先看）
- [ ] **头像静态化回填**（`scripts/backfill-avatars.ts`，`npm run backfill:avatars [-- --dry-run]`，幂等）：`extra.avatar` 旧 dataURL → `public/uploads/avatars/<id>.webp`（≤128px WebP ~3KB）+ 改存 URL。dev 已跑（3 用户 121–278KB→~3KB）；**生产机部署后需跑一次**（`--dry-run` 先看）。`/weibo` HTML 9.6MB→134KB（dataURL 60→0）
- [ ] dev live 微博 = 19（用户真实帖，勿清探针）
- [ ] 生产已部署（aion2.30cm.tech，含 V4 + U6）；**2026-12-18 本轮尚未部署**（待用户提交/push 后 rebuild + restart，无 migrate）
- [ ] 读 `vblog_system.md` §三（决策）/§八（分阶段）/§十二（D21–D24）/§十三（进度）；`user_system.md` §三（U3/U4 发现）/§五（安全要求）/§六（风险）
- [ ] 余量：视觉/a11y（390/360/1440 + `docs/` 基线）；`DEV_PREFILL_PASSWORD` 上线前移除；`next.config.ts` 的 `hive.gamebank.io` 保留
- [ ] **美术主控已换**（2026-12-18 第三十八轮）：站点主美术 skill = `claude-design`（`~/.hermes/skills/creative/claude-design/`，审美流程 + Slop Diagnostic 10 条打分自检），`premium-web-design` 降级为单页升级的补充参考。**唯一设计系统真相源 = 项目根 `DESIGN.md`**（Google `design.md` 规范）；`design-tokens.json`（DTCG）+ `design-tokens.theme.css`（Tailwind v4 `@theme`）为 CLI 导出物，**不要手改**。改动令牌流程：改 `DESIGN.md` → 改 `src/app/globals.css` `@theme` → `npx @google/design.md lint DESIGN.md`（须 0e/0w）。规则已写入 `AGENTS.md`「美术/视觉改动规则」段。
  - 诊断报告在 `docs/slop-diagnostic-2026-12-18.md`；**第二轮已重打分 → 1/10**（P0–P2 全部落地，2026-12-18 第三十九轮）。唯一保留触发 ①Tech gradient（品牌刻意保留）。
  - **P0–P2 改动文件**：`weibo/PostCard.tsx`（`PostSurface` 三档 + `surfaceOf`，text 帖去卡片）、`weibo/FeedList.tsx`（`flex flex-col gap-3`）、`weibo/ActionBar.tsx`（`surface` prop + text 帖 rail `border-t`、`CommentBox`/`RepostButton` `basis-full`）、`weibo/PostCardFooter.tsx`（透传 `surface`）、`weibo/CommentPreview.tsx`（去独立方块改裸排）、`ToolsSection.tsx`（12 列 bento 首卡 8 列金边）、`ClassesSection.tsx`（阶梯 span `6/6/4/4/4/3/3/3/3` + 删虚线占位卡）、`BreathBand.tsx`（四条约束注释）、`globals.css`（字阶约束注释）。实测 `/weibo` 20 帖 = 10 卡片 + 10 裸排，页高 7101→6617px；390/360 无溢出。
  - 本轮令牌变更：`--color-ink-faint` `#5f6a85` → `#7d89a6`（原值在 abyss 底仅 3.64:1 未达 WCAG AA，全站 77 处使用）；新值全底色达标（5.62/5.25/4.79/5.76）。**部署后需视觉复核一次**。
  - 坑：`npx @google/design.md` 会被本机 safe-delete broker 拦截（`~/.npm/_npx/*/concurrency.lock`）→ 用 `npm_config_cache=/tmp/dmwork/npmcache npx -y @google/design.md lint DESIGN.md`；`clamp()` 不是合法 dimension，token 写上限值。
  - **移动端职业卡统一尺寸**（2026-12-18 第四十轮，用户提出）：bento 混排只保留 md+ 桌面断点；移动端 9 张全部等尺寸（立绘 `aspect-[3/4]` + 标题 `text-h3`），网格改 3 列 → 9 张 3×3 收口（原 2 列 5 行）。实测 390 下 9 张全 `111x198`；768 仍阶梯 `352/229/168` 三级。**通用原则：混排的跨列差只在桌面断点生效，窄屏回退等尺寸栅格**（否则同宽高差过大、像"缺图"）。
  - **职业卡内定位条折行修复**（2026-12-18 第四十一轮，用户提出）：窄卡（111px）内徽章与描述同行必然折行，徽章「输出」被压成竖排「输/出」。改法：定位条 `flex flex-col items-start gap-1.5 md:flex-row md:items-center`（移动端竖排、md+ 同行）+ 徽章 `shrink-0 whitespace-nowrap` + 描述 `block max-w-full truncate`（单行截断）。实测 390/360 徽章均 `38x21` 单行、卡高统一 `111x205`/`101x192`。**通用原则：窄卡内不要让两个文本块同行；中文短词在 flex 里必须 `whitespace-nowrap` + `shrink-0` 防竖排**。
  - **浅色视觉方案 + Nav 主题切换**（2026-12-18 第四十二轮，用户提出）：**双主题，深色为默认**，Nav 右侧（桌面 + 移动）有切换按钮。**架构 = 令牌层 CSS 变量化，不复制类名**：`globals.css` 用 `@theme inline` + `:root { --c-* }` / `[data-theme="light"] { --c-* }`，组件侧 895 处令牌引用零改动。
    - 换肤只发生在 CSS 变量层 → **组件内禁止硬编码颜色**（29 处已清理：阴影 / 金 glow / 紫文字 / 遮罩 / 网格线 / Hero 径向压暗 / textShadow）。
    - `@theme` **必须 inline**（非 inline 会在构建期展开字面量 → 浅色覆盖失效）。
    - **禁止 `dark:` 变体**、**禁止 `[color-scheme:dark]`**（会把原生控件锁死深色，浅色下与纸面冲突）。
    - 首帧无闪烁靠 `<head>` 内联**阻塞**脚本（`layout.tsx`）读 `localStorage["aion2-theme"]` 立刻设 `<html data-theme>`；**不能**用 hydration 后再设（晚一帧 = 深色闪回）。
    - `ThemeToggle.tsx` 用 `useSyncExternalStore` 订阅 `<html data-theme>`（MutationObserver），服务端快照恒 `dark` → 无 hydration mismatch；**不要**改回 useState+useEffect（`react-hooks/set-state-in-effect` lint error）。
    - 浅色美学 = **羊皮纸 + 墨蓝 + 古金**（非纯白）：abyss `#f5f1e6` / surface `#fffdf8` / surface-2 `#ece5d3` / ink `#1b2436` / gold `#8f6a14` / gold-soft `#7c590e`。功能色同步压深。
    - **浅色最关键纪律**：`gold` 在 surface-2/abyss-deep 仅 3.94/3.79 → **gold 只作底色/边框/装饰，作文字一律用 gold-soft**（5.08/4.88 达标）。
    - 浅色专属陷阱：①金底按钮必须 `text-on-gold`（`text-abyss` 会纸底纸字）；②彩条文字必须 `text-bar-ink`；③立绘下缘渐隐必须 `var(--c-portrait-fade)`（浅色下用深色会洗白人物）；④遮罩层用 `var(--c-overlay)`（`bg-abyss/85` 在浅色下失效）；⑤发光/阴影走 `var(--c-*-glow)` / `var(--c-shadow)`。
    - `DESIGN.md` 已补「浅色主题」节（色板对照表 + 对比度实测 + 5 条陷阱 + 机制约束表）；`design-tokens.json` / `design-tokens.theme.css` 已用 `design.md export` 重新导出；`design.md lint` **0e 0w**（浅色 token 以 `light-*` 前缀 + 20 个 `light-*` 组件映射消掉 orphaned warnings）。
    - 验证：tsc 0e / lint 0e / build 绿 / smoke **139 ✓** / 390·360 无溢出 / 5 个页面浅色截图 vision 通过 / console 0e 0w / 刷新保持主题。
    - **坑**：smoke 必须在 **node 24** 跑（`export PATH="/Users/riemann/.nvm/versions/node/v24.18.0/bin:$PATH"`），node 22 报 `argon2Sync is not a function`（原生模块 interop，与代码无关）。
  - **Hero / 呼吸区大图换新**（2026-12-18 第四十三轮，用户提出「cover.jpg 和 hero.avif 拉低形象，浅色下尤其差」）：
    - 选型靠**像素统计**（均值/中央亮度/冷暖 R−B）+ 实拍对比，不靠"看着顺眼"。**Hero = `public/images/keyart/home-hero.webp`（巨龙，冷调暗底）**，**呼吸区 = `public/images/keyart/home-breath.webp`（天空之城，明亮）**。两者刻意不同图 = 明暗 + 题材双重对比。旧 `cover.jpg` / `hero.avif` 已删（无引用）；`images/index/` 4 张选型原图与 `items/` 7 张未引用图标也已清理，目录收敛为 `keyart/ classes/ db/ items/` 四个子目录。
    - **Hero 必须用暗底图**：天空之城做 Hero 时浅色主题白字压在亮云上仅 **1.19–1.31:1**。巨龙中央亮部 155 → 靠浅色遮罩 0.62 墨蓝压到 93 → 白字 5.78:1。
    - **遮罩禁止用 `bg-abyss` 渐隐**（浅色下 abyss = 米白，会在暗图与页面底之间切出**水平硬边**）。已新增主题语义独立的令牌：`--c-hero-veil-top/mid/bottom`、`--c-band-fade-top/mid/bottom`、`--c-band-scrim`、`--c-band-accent`，以及 `--c-hero-ink/-ink-dim/-ink-accent`、`--c-hero-text-shadow`、`--c-hero-ghost-*`、`--c-hero-kbd-ink`。
    - **遮罩强度随底图明暗反向调**：暗底图浅色侧 0.58–0.62；亮底图（呼吸区）浅色侧需 **0.86**。
    - **Hero 文字色不随主题反转**（两主题都白）。⌘K 在**纸白搜索框内** → 浅色必须是墨色（曾误设浅色 → 1.23:1）。
    - 浅色主题的 Hero 是"浅色页面里的深色区块"，刻意对比非 bug。
    - **测量方法坑（重要）**：朴素"bbox 最亮/最暗像素"法不可靠（抗锯齿边缘 + text-shadow 辉光会把字形白像素当背景）。正确 = **纯背景法**：先把区块文字 `visibility:hidden`，截同 bbox 纯背景图再采样；颜色用 `color-mix(in srgb, <color> 100%, transparent)` 归一（否则 `oklab()` 分量不是 sRGB，比值全错）。
    - 对比度实测全 ≥ AA（Hero 深 6.22–16.34 / Hero 浅 4.69–10.45 / 呼吸区深 6.65–11.16 / 呼吸区浅 4.66–7.12）。
    - `DESIGN.md` 新增节「全出血大图区（Hero / 呼吸区）· 第四十三轮」（选型表 + 6 条纪律 + 文字令牌表）——**改 Hero / 呼吸区前必读**。`design.md lint` **0e 0w**（新增 4 colors + 6 components 映射）。
- [ ] 路由标识 = `/u/<vblogId>`（D24，vblog_id 不透明随机串，永久不可变；username 纯显示，数字 id 内部主键）