# 部署包 · 2026-12-13 — 微博 V4（搜索 /search + 软删 deletePostAction，零 schema）

> 每次部署新建一个 `scripts/deploy/<date>/` 子文件夹隔离；本包只含本次部署所需。
> 对应提交链（生产基线 `fdeacb6` = 2026-12-12 D24 vblog_id 之后）：
> `597b4ed`（交接文档 V4 起点）→ `8ca5601`（交接文档 V4 现状同步）→ `77b3bdf`（**V4 搜索 + 软删**）。
>
> **零 schema 变更**：`git diff fdeacb6..HEAD -- src/lib/db/schema.ts src/lib/db/migrations/` 为空；
> V4 全走既有 9 表（vblog_post.content/visibility/deleted_at、user_info.username/vblog_id），
> **不跑 migrate** → 升级 = 代码部署（git pull + rebuild + restart）。

## 内容

| 文件 | 说明 |
|---|---|
| `README.md` | 本文件（升级说明 + 运行步骤）。 |
| `verify-prod.ts` | **回读核验脚本**（自包含、幂等、只读）：9 张 `vblog_*` 表 + V2/V3 依赖列 + **V4 依赖列点名**（`vblog_post.content`/`visibility`、`user_info.username`）+ D24 `user_info.vblog_id`（沿用 2026-12-12，防基线漂移）。不写库。 |

## 范围（相对生产基线 `fdeacb6`）

| 块 | 提交 | 内容 |
|---|---|---|
| **V4 搜索** | `77b3bdf` | `/search?q=`（URL 驱动，可分享/回退）：`searchPosts`（MVP LIKE，S2 可见性门：public OR own-private，游标 id DESC）+ `searchUsers`（username LIKE）+ `SearchClient`（微博/用户双 tab、引导态、追加式加载更多）+ Nav 搜索入口。 |
| **V4.1 首访修复** | `77b3bdf` | `/search` `instant=false` + searchParams 顶层 await（脱离 PPR Suspense 流式槽 → 首访完整 HTML，修「首访 skeleton 不落地须刷新」）；SearchClient `key={q\|tab}`（push 后重挂载重置 state，修「改词再搜停旧结果」）。 |
| **V4 软删** | `77b3bdf` | `deletePostAction`（author-only，`deleted_at` 软删，计数保留 D5，原博转发数回补 GREATEST）+ PostCard `DeleteButton`（own post）。 |

**新增 server actions（需 rebuild 注册）**：`deletePostAction`、`searchPostsAction`、`loadMoreSearchAction`、`searchUsersAction`、`loadMoreSearchUsersAction`。
**新路由**：`/search`（`ƒ` 动态，`instant=false`——非 PPR，首访完整渲染）。

## ⚠️ 零 schema 变更（对照 2026-12-12 有 schema）

- V4 不触碰 `schema.ts` / `migrations/`；migrations 仍为 `0000_u2f` + `0001_boring_chamber` + `0002_vblog_id`（生产基线已含）。
- 升级 = `git pull` + `npm run build` + `pm2 restart`（rebuild 注册新 actions + `/search` 路由生效）。

## 运行（生产机，仓库根目录）

```bash
# 前提：.env.local 已指向生产库（DATABASE_URL=mysql://…/db_aion2_prod）
# 前提：2026-12-12 包已跑过（migrate:0002）——D24 vblog_id 基线已含。

# ① 拉代码
git pull   # → main（HEAD = 77b3bdf，含本包提交链）

# ② （建议）回读核验（只读，不写库）：V4 依赖列 + D24 vblog_id 应全 ✓
npx tsx scripts/deploy/2026-12-13/verify-prod.ts
#   （脚本自加载仓库根 .env.local；亦可 node --env-file=.env.local --import tsx …）

# ③ 重建 + 重启（新 actions 注册 + /search 路由构建期生效；顺带解配图 boot 缓存坑）
npm run build
pm2 restart <app>   # 或 systemctl restart <unit>
```

幂等可重跑：② 只读核验；③ rebuild 重注册 actions、重建 public/ 静态表。

## ⚠️ 生产相关配置（rebuild 才生效，构建期读）

- **`serverActions.allowedOrigins: ["aion2.30cm.tech","*.30cm.tech"]`** —— 生产 CSRF 信任域，已含（V4 新 actions 同文件，一并注册）。
- **`bodySizeLimit: "8MB"`**（next.config.ts，2026-12-10 已调）—— 本次未变，rebuild 一并带上。

## ⚠️ 配图服务坑（沿用前包结论）

`next start` 启动那一刻扫 `public/` 建静态路由表；运行期新增文件不在表里 → 404，重启前不生效。
- **即时**：rebuild + restart（本包 ③）→ 缓存重建。
- **根治（推荐）**：nginx 直出 `/uploads`（`location ^~ /uploads/ { alias …/public/uploads/; }`）。

## 验证（升级后自检）

```bash
# 页面可达（/search = ƒ 动态，非 PPR；其余沿用前包）
curl -s -o /dev/null -w "%{http_code}\n" https://aion2.30cm.tech/search          # 200（引导态）
curl -s -o /dev/null -w "%{http_code}\n" "https://aion2.30cm.tech/search?q=%E5%AE%98%E6%96%B9"  # 200（带词）
curl -s -o /dev/null -w "%{http_code}\n" https://aion2.30cm.tech/weibo           # 200（沿用前包）
```

人工验收点：
1. **搜索首访**：`/search`（无 q）直接引导态完整（非 skeleton）；`/search?q=词` 直达出结果（分享链接可复现）。
2. **提交搜索**：输入词 →「搜索」/回车 → URL `?q=&tab=` → 结果即时显示（不须刷新）。
3. **改词再搜**：同页内换词提交 → 新结果（不残留旧结果）。
4. **双 tab**：微博/用户切换（用户按 username LIKE；空态提示正确）。
5. **软删**：own post 卡片「删除」→ 消失（计数保留、原博转发数回补；他人卡片无删除钮）。
6. **S2 可见性门**：匿名只搜 public；own-private 可见（登录态）。
7. **加载更多**：搜索页「加载更多」追加式（游标 id DESC，去重按 id）。
