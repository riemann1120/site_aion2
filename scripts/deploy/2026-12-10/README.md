# 部署包 · 2026-12-10 — 微博系统 schema（V0–V1c）

> 每次部署新建一个 `scripts/deploy/<date>/` 子文件夹隔离；本包只含本次部署所需。
> 对应提交链：`c38dd83`（V0 九表）→ `208cdb0`（V1）→ `e2d77eb`（V1b）→ `553c156`（V1c）。

## 内容

| 文件 | 说明 |
|---|---|
| `migrate.ts` | **主运行脚本**（自包含、幂等）：建 9 张 `vblog_*` 表 + FK×15 + INDEX×12，回读核验列名清单（与 dev 基线一致）。不依赖 drizzle-kit。 |
| `0001_boring_chamber.sql` | drizzle-kit 生成的原始迁移 SQL（canonical source；`migrate.ts` 语句与其等价，改为 FK/INDEX 内联 + IF NOT EXISTS 幂等风格）。 |

## 运行（生产机，仓库根目录）

```bash
# 前提：.env.local 已指向生产库（DATABASE_URL=mysql://aion2_app:***@…/db_aion2_prod）
# 前提：四表基线已存在（auth_credential/user_info/user_login_log/user_logout_log）
#       —— 首部署 = scripts/bootstrap-prod.ts；此后 = scripts/migrate-prod.ts（幂等）
npm run migrate:weibo
```

幂等可重跑：表已存在 → `IF NOT EXISTS` 跳过；FK/INDEX 内联于建表语句（新建时一并生效）；重跑只补差量，末尾回读核验 9 表列名清单，全 ✓ 即就绪。

## 范围

微博系统 V0 数据模型九表（`vblog_system.md` §四 / D16 vblog_ 前缀）：
`vblog_post`（含 visibility public/private，V1c）、`vblog_post_image`、`vblog_comment`、`vblog_post_like`、`vblog_user_follow`、`vblog_user_follow_stat`、`vblog_mention`、`vblog_topic`、`vblog_post_topic`。
FK：vblog_*（post/comment/like/follow/image）→ `user_info.id` CASCADE；vblog_comment/like/image/mention → `vblog_post.id` CASCADE（S10）。

## 代码侧（git pull 即可，无额外步骤）

- `/weibo` 页（App Shell + Suspense，◐ PPR）、Composer（公开/仅自己开关）、FeedList、PostCard、Nav「微博」入口。
- Server Action `createPostAction`（发布 + dataURL→Buffer→`public/uploads/` 落盘）。
- ⚠️ 运行时配图目录 `public/uploads/`（.gitignore，V3 OSS 前不入库）——生产机首发帖自动建；无 OSS 依赖。

## ⚠️ 配图服务坑（2026-12-10 实测）

**现象**：图写进 `public/uploads/<yyyymm>/` 成功、路径对，但 `https://aion2.30cm.tech/uploads/...` 404（prerendered not-found 页）。

**根因**：`next start` 在**启动那一刻**扫描 `public/` 建静态路由表；**运行期新增的文件不在表里 → 404**，重启前不生效。dev（`next dev`）热监听 `public/` 故无此问题。实测：boot 前存在的图 → 200；boot 后新写的图 → 404。

**即时修复**：重启进程（pm2 restart / systemctl restart）→ 缓存重建，图即服务。

**根治（推荐，免每次重启）**：nginx 直出 `/uploads`（= vblog_system.md D3「nginx 直出」本意），不走 Next：

```nginx
location ^~ /uploads/ {
    alias /path/to/repo/public/uploads/;   # 指到 prod 仓库的 public/uploads
    expires 30d;
    add_header Cache-Control "public, immutable";
}
```

`^~` 优先于 proxy_pass；上传即写即服务，与 Next 重启解耦，省 Next 静态开销。可选加固：`UPLOAD_ROOT`（`src/lib/weibo/constants.ts`）改环境变量指向仓库外固定目录，配合 nginx alias，与 git/属主解耦（V3 OSS 前本地磁盘最优形态）。
