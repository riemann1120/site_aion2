# 交接文档 — site_aion2（微博系统 V2 收尾 → V3）

> **日期**：2026-12-11 · **分支**：`main`（= `atom/main`，已 push）· **HEAD**：`7fc24e5`
> **受众**：新会话编码 agent / 接手开发者。技术记录（md）。
> **SSOT**：全站 = `plan.md` · 用户系统 = `user_system.md` · 微博系统 = `vblog_system.md`（本文不重复其细节，只给锚点与现状）。

---

## 一、当前状态（一句话）

微博系统 **V0–V2.5c 完成**（发布 / feed / 转评赞互动闭环 / 详情页 / 即时更新 feed），
`main` = `atom/main` = `7fc24e5`，工作树干净。**V2 暂告一段落，下一会话启动 V3（关注 + 个人主页）。**

- `origin/main`（GitHub）落后 `atom/main` 61 提交 —— 用户主推 atom（`https://atomgit.com/Think4Nothing/site_aion2`），origin 备用。
- 生产 = `aion2.30cm.tech`（nginx/1.24 Ubuntu，`next start`，DB `db_aion2_prod`）；生产基线 = `efd87bc`（九表迁移）。最近生产部署包 = `scripts/deploy/2026-12-11/`（V2/V2.5/V2.5b 代码升级，零 schema 变更）。
- **dev DB** = `db_aion2_platform`（`.env.local`，`db_aion2_user`，空 pepper）；live 微博基线 = 19（用户真实测试帖 114/115/118 等，勿清）。

---

## 二、提交链（V2 全程，`main` 上）

```
01c7d35  V2（分叉 vblog-v2）互动闭环：toggleLike/createComment/createRepost + ActionBar + CommentList + /weibo/[id] 详情页；types.ts 迁出；smoke S9（74✓）
6a1fb97  V2.5 feed 内联评论预览：hydratePosts withComments（每帖最新 3 条）+ CommentPreview + PostCardFooter（乐观回填）+ viewerUsername 链
6255859  V2 收尾：next.config allowedDevOrigins（D21 水合修复）+ getFeed/getReposts 游标 off-by-one（D22）
588c22a  doc：双底栏修复补记
b533048  V2.5 修复：feed 卡片双底栏（PostCard L110 无条件 ActionBar + footer 内嵌 → 重复两行；去 L110）
0610fa8  V2.5b「加载更多」改追加式（不再整页翻页）+ 游标统一严格小于 id<cursor（D22 修订）
f297c0e  doc：D22 修订 + §十三 V2.5b
0a38a4f  部署包 scripts/deploy/2026-12-11（V2/V2.5/V2.5b 生产升级，零 schema）
9b46a12  清理：删探针脚本 + .gitignore 防复发（/scripts/_probe_*.mjs、/scripts/tmp-*）
513cea0  V2.5c 转发即时更新 feed（D23）：createRepostAction 返完整转发行 → onReposted 插 FeedList 顶部；RepostButton 补转发计数
7fc24e5  V2.5c 发帖即时更新 feed（D23）：createPostAction 返完整原创行 → Composer onCreated → WeiboBoard 桥（FeedList forwardRef handle prepend）插顶；FeedList 改 forwardRef 避 set-state-in-effect
```

分叉分支 `vblog-v2`（HEAD `6255859`）已合回 main，可留作参考或删除。

---

## 三、架构地图（微博系统）

### 数据层（9 表，`vblog_` 前缀，dev/prod 均已迁移 ✓）

`vblog_post`（19 列，含 `visibility`/`like_count`/`repost_count`/`comment_count`/`repost_of_id` 自引用/软删 `deleted_at`）·
`vblog_post_image` · `vblog_post_like` · `vblog_comment`（`reply_to_comment_id` NULL 预留楼中楼）·
`vblog_post_topic`（UNIQUE post+topic）· `vblog_mention`（UNIQUE post+mentioned）·
**`vblog_user_follow`（V3 用，表已建）** · **`vblog_user_follow_stat`（V3 用，表已建）** · `vblog_topic`。

- schema：`src/lib/db/schema.ts`（`vblogUserFollow` @484、`vblogUserFollowStat` @527，类型 `DbVblogUserFollow`/`DbVblogUserFollowStat` @691+）。
- 原则（D11/D16）：vblog 一律新表，不动 user_info 四表（`auth_credential`/`user_info`/`user_login_log`/`user_logout_log`）。

### DAL（`src/lib/weibo/dal.ts`，`"use server"`）

已实现：`getFeed`（关注 UNION 自身，`id<cursor`，hydrate）· `getPost(id, viewer)` ·
`getUserProfile(username)`（**V0 骨架**：只查 user_info，`postCount=0` 硬编码，无 follow/stat/isFollowing —— V3 补全）·
`createPost` · `createComment` · `toggleLike` · `createRepost` · `getComments` · `getReposts`。

V3 待补（`vblog_system.md` §5.2 草拟签名）：`toggleFollow(followerId, followeeId)` ·
`getUserProfile` 完整版（`isFollowing` + `stats{postCount,followCount,followerCount}`）· 关注/粉丝列表查询。

### Server Actions（`src/app/actions/weibo.ts`，`"use server"`）

`createPostAction` · `toggleLikeAction` · `createCommentAction` · `createRepostAction` · `loadMoreAction`。
V3 待补：`toggleFollowAction`。

### 类型（`src/lib/weibo/types.ts`）

`FeedPost`（扁平化查询结果）· `CreatePostResult{ok,id,post?}` · `CreateRepostResult{ok,id,post?}` · `UserProfile`（V3 扩）。
**注意**：`CreatePostResult`/`CreateRepostResult` 单一源在 types.ts（actions/weibo.ts 已删局部重复，统一 import）。

### 组件（`src/components/weibo/`）

`Composer`（发帖器，`onCreated`）· `FeedList`（**forwardRef**，`FeedListHandle.prepend`，本地 posts state，加载更多/转发/发帖均即时插顶）·
`WeiboBoard`（"use client" 客户端桥，串 Composer+FeedList，持 `feedRef`）· `PostCard` · `PostCardFooter` · `ActionBar`（点赞/评论/转发，乐观）·
`PostBody`（@/# 高亮）· `PostImages` · `CommentPreview`（feed 内联预览）· `CommentList`（详情页）。

### 页面（App Router）

`/weibo`（feed 首页，◐ PPR；`BoardSlot` → `WeiboBoard`）· `/weibo/[id]`（详情，◐ PPR；PostCard + RepostCard 原博摘要）。
V3 待建：`/u/<username>`（个人主页，公开）· `/u/<username>/follow` & `/follower`（登录守卫）· `/topic/<slug>`（V4）· `/search?q=`（V4）。

### 常量（`src/lib/weibo/constants.ts`）

`POST_MAX_CHARS=200` · `POST_MAX_IMAGES=4` · `FEED_PAGE_SIZE=20` · `FEED_COMMENT_PREVIEW=3` · `COMMENT_MAX_CHARS=1000` ·
`IMAGE_MAX_BYTES=5MB` · `TOPIC_LEN_MIN=4`/`TOPIC_LEN_MAX=32` · `UPLOAD_ROOT="public/uploads"`（`UPLOAD_URL_PREFIX="/uploads"`）· `SERVER_ACTION_BODY_LIMIT="3MB"`。

---

## 四、关键模式与坑（V3 必读）

### 4.1 「即时更新 feed」模式（V2.5c，D23）

`FeedList` 是 `"use client"`，`posts` 在本地 `useState` —— **`router.refresh()`/`updateTag` 重取 RSC payload 不回填本地 state**（本地 state 是孤岛）。
故「发帖/转发后要立即见」走**乐观插入**：action 成功 → `getPost` 取完整行随 `{ok,id,post}` 回客户端 → 组件 `onCreated`/`onReposted` 上抛 → `FeedList.prepend`（forwardRef imperative handle，按 id 去重插顶）。
- **WeiboBoard 客户端桥**：Composer 与 FeedList 在 `page.tsx` 是两个独立 Suspense 槽（无共享父 client 边界）→ 桥持 `feedRef`，`onCreated → feedRef.current.prepend(p)`。
- **lint 规则 `react-hooks/set-state-in-effect`**：禁 effect 内直接 setState。故 FeedList 用 `forwardRef`+`useImperativeHandle`（`prepend` 方法）而非「prop + useEffect」。新增跨组件状态推送时沿用此模式。
- `updateTag("vblog-feed")`/`router.refresh()` 仍调（权威后台回填，对本地 state 无效，保真）。

### 4.2 游标语义（D22 修订）

feed/列表游标 = **严格小于 `id < cursor`**（cursor = 上页末条 id，天然不含本条）；`nextCursor` 仅 hasMore 时非空（到底 → null → 按钮消失）。
`getComments` 例外（id ASC，`id > cursor` 语义正确，不动）。

### 4.3 headless harness 探针坑（验证用，非生产 bug）

- **rAF 饥饿**：headless 后台标签 `requestAnimationFrame` 饥饿 → React Suspense `$RC`（reveal 回调）不跑 → 内容卡 `<div hidden id="S:1">` 容器（textarea 0×0、计数恒 0、按钮假死、双 header）。
  **修** = `Page.addScriptToEvaluateOnNewDocument(source="window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),16); window.cancelAnimationFrame=id=>clearTimeout(id)")` + **reload**（shim 须随新 document 生效，注册后必须 reload）。
- **session cookie**：探针需登录态 → ioredis `setex session:{sid} <userId> EX 604800` + `Network.setCookie`（`aion2_session`，base64url randomBytes(32)）。脚本 `scripts/_probe_*.mjs`（gitignore：`/scripts/_probe_*.mjs`、`/scripts/tmp-*`），跑完即删，`--env-file=.env.local`。
- **DB 表名** = `vblog_post`（**单数**，非 `vblog_posts`）。
- **验证链**：`npx tsc --noEmit` → `npm run lint`（0 err 0 warn）→ `npm run build`（绿；`/weibo` = ◐ PPR）→ 浏览器全流程（登录态，390+1440）。

### 4.4 其他既有坑（memory 有档）

- `write_file`/`patch` 内引号密钥形字面量（密码/PIN 状）可能被脱敏层写成 `***`（全角幸存）→ 写后验 codepoint，或派生/export 单源。
- **Next 16.5 生产坑**：`next start` boot 扫 `public/` 建静态路由表，运行期新增文件（`public/uploads/`）→ 404 直到重启。修 = 重启进程，或 nginx 直出 `/uploads`（`location ^~ /uploads/ { alias …/public/uploads/; }`，根治）。
- Turbopack dev：`next.config` `allowedDevOrigins=["127.0.0.1","localhost"]`（HMR `/_next/*` 跨源拦截 → client 不执行）。
- 生产 Server Actions CSRF：`experimental.serverActions.allowedOrigins=["aion2.30cm.tech","*.30cm.tech"]`（nginx `x-forwarded-host` 上游视角 ≠ 公网 origin）。

---

## 五、V3 起点与范围（关注 + 个人主页）

**SSOT 锚点**：`vblog_system.md` §一（F3/F4）、§三（D11/D15/D18/D19/D20）、§4.5/4.5b（follow 表）、§5.2（DAL 签名草拟）、§6.3/6.4（页面设计）、§八（V3 行 + 8.1 验收门）。

### 5.1 前置：U3/U4 余量（D19/D20 = V3 前补）

- **U3 = `src/proxy.ts` 登录守卫（待做）**：现状**无 `src/proxy.ts`、无 middleware**。matcher 覆盖 `/weibo/*`、`/u/*/follow`、`/u/*/follower`；未登录 → `/login?next=`（深链回跳）。授权 = proxy 乐观（cookie 存在性）+ action/DAL 内复验（Redis GET + `status='active'`）。Next 16 新约定（R3：运行时/限制待证，设计仅依赖 sid 存在性，不行为守卫下沉各 page）。
- **U4 = `UserProvider`（待做）**：现状无 `src/components/user/`；但 Nav 两态 + `UserMenu`（`src/components/Nav.tsx`，用户名 + 退出登录）已做（U2c），`HomeNav` Suspense 流式已做。Provider/基线核查待。
- **会话读侧已就位**：`getSessionUserId()`（`src/lib/auth/session.ts`）——V3 页面读会话靠它，**不阻塞**（V0–V2 已用此模式，未依赖 proxy）。
- **Q8 Nav 提升 layout（现状 per-page）**：Nav 现挂各 `page.tsx`（HomeNav Suspense 模式），未提升到 `layout.tsx`（body 只有 `{children}`）。V3 加 `/u` 页时一并处理（提升或沿用 per-page，保持一致）。

### 5.2 V3 交付物（`vblog_system.md` §八 V3 行）

| 任务 | 说明 |
|---|---|
| `toggleFollowAction` | 关注/取关；`vblog_user_follow`（UNIQUE follower+followee）+ `vblog_user_follow_stat` 计数（`follow_count`/`follower_count`）；GREATEST 防负、ER_DUP_ENTRY 幂等（同 toggleLike） |
| `/u/<username>` | 个人主页（公开）：`UserProfileCard`（头像/用户名/简介 `user_info.extra.bio` + 计数行「微博 N · 关注 N · 粉丝 N」+ [关注/已关注] 按钮）+ PostCard 列表（该用户微博，游标分页） |
| `/u/<username>/follow` & `/follower` | 关注/粉丝列表（登录守卫）：头像+用户名+简介摘要+[关注/互相关注]，游标分页（每页 20） |
| DAL `toggleFollow` / `getUserProfile` 完整版 | 见 §5.1；`getUserProfile` 从 V0 骨架（postCount=0 硬编码）补全 `isFollowing`+`stats` |
| Nav/UserMenu「我的主页」 | Q7：UserMenu 加「我的主页」→ `/u/<username>`（现状 UserMenu 只有用户名+退出，**未加**） |

**验收门**（§8.1）：lint 0/0 · tsc 0 · build 绿（`/weibo` ◐ PPR）· smoke S7 扩展（关注查询回读）· 浏览器全流程（关注 → feed 出现其微博；粉丝列表正确；主页计数准确；登录守卫 proxy matcher）· console `[weibo]` payload/result。

### 5.3 依赖链与顺序

`V0 → {V1, V2} → V3 → V4`（§八）。V3 = 关注 + 个人主页；V4 = 话题（`/topic/<slug>`）+ 搜索（`/search?q=` LIKE）+ `deletePostAction`（软删）+ 视觉/a11y 收尾。
建议 V3 内顺序：**U3 proxy 守卫 → DAL（toggleFollow + getUserProfile 完整版 + follow/follower 列表）→ actions（toggleFollowAction）→ `/u/<username>` 页 → follow/follower 页 → UserMenu「我的主页」**。

---

## 六、遗留小项（非阻塞，V3/V4 可一并处理）

1. **详情页正文 `PostCard` 未接 `onReposted`**：在 `/weibo/[id]` 详情页转发该帖时，转发行不会即时插顶（同 4.1 根因；主页发帖/转发已修，详情页转发行是独立列表）。要不要补，接手者定。
2. **`RepostButton` 原博计数渲染孤岛**：`FeedList.onReposted` 数据层给原博 `counts.repost` +1，但 feed 内原博卡的 RepotButton 本地 `count` state 无 render-sync effect → 该 +1 在重挂载/refresh 前不可见（数据层已对齐）。低优先。
3. **`origin/main`（GitHub）落后 atom 61**：用户主推 atom；如需同步 origin，`git push origin main`（用户自定）。

---

## 七、常用命令

```bash
# 验证链
npx tsc --noEmit && npm run lint && npm run build
npm run smoke                      # = node --env-file=.env.local --import tsx scripts/smoke.ts（S7 扩展）
# dev
npm run dev                        # http://127.0.0.1:3000/weibo（allowedDevOrigins=127.0.0.1/localhost）
# DB（dev = db_aion2_platform）
node --env-file=.env.local scripts/<probe>.mjs   # 探针脚本，跑完即删
# git
git log --oneline -12 ; git status --short
git rev-list --count atom/main..main            # = 0 即已 push
```

---

## 八、交接清单（接手者核对）

- [ ] `main` = `atom/main` = `7fc24e5`，工作树干净（`git status`）
- [ ] `npx tsc --noEmit` / `npm run lint` / `npm run build` 绿（`/weibo` ◐ PPR）
- [ ] 9 表 vblog_*（dev `db_aion2_platform` + prod `db_aion2_prod`）均已迁移，含 `vblog_user_follow`/`vblog_user_follow_stat`
- [ ] dev live 微博 = 19（用户真实帖，勿清探针）
- [ ] 读 `vblog_system.md` §三（决策）/§八（分阶段）/§十二（D21–D23）/§十三（进度）
- [ ] V3 前置：U3 `proxy.ts` 守卫 + U4 `UserProvider`（D19/D20）；会话读 `getSessionUserId()` 已就位
- [ ] V3 起点接口：`getUserProfile`（V0 骨架待补全）+ `vblog_user_follow`/`_stat` 表（已建）
```