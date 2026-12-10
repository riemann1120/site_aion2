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

## ⚠️ nginx 目录权限（403，2026-12-10 实测）

**现象**：nginx `alias` 配好 + 文件在，但 `/uploads/...` 403 Forbidden（nginx 错误页，非 Next）。

**根因**：nginx worker（`www-data`）以 **other** 身份读文件，需要**路径每一级父目录都有 `o+x`**（execute/traverse = 能穿过，非列表）+ 文件 `o+r`。`namei -l <file>` 逐级摆出 owner/mode，找 other 位缺 `x` 的那级。实测断点 = `/root`（`drwx------` 0700，other 全空）→ `www-data` 穿不过。

**修复**（owner/root 跑 chmod，不用切用户；`www-data` 只管读）：

```bash
chmod o+x /root          # 断点那级补 other-execute（只补 x，不补 r，保持能穿不能列）
# namei 报哪级缺就补哪级；文件本身 0644（o+r）已够
```

验证：`sudo -u www-data cat <file> > /dev/null && echo READABLE` → READABLE + curl 200 = 通。

## ⚠️ 上传尺寸关（「有的图行有的不行」，2026-12-10 实测）

图片上传链上**三道尺寸关**，最紧的一道是瓶颈：

| 关 | 值 | 位置 | 作用 |
|---|---|---|---|
| ① 单图上限 | 5MB | `constants.ts` `IMAGE_MAX_BYTES` | Composer 本地滤 + 服务端兜底 |
| ② base64 膨胀 | ×4/3 | dataURL 编码 | 5MB 图 → 6.67MB body |
| ③ Server Action body | ~~3MB~~ → **8MB** | `next.config.ts` `serverActions.bodySizeLimit` | 超了 action 拒（「图片格式或大小不合法」） |
| ④ nginx client_max_body_size | **默认 1m** | nginx（proxy） | 超了 **413** |

**根因**：旧值 ③=3MB → 能过的单图原始尺寸 = `3MB ÷ (4/3)` = **2.25MB**；2.25–5MB 的图被拒 → 「有的行有的不行」。nginx ④ 默认 1m 另卡一道（413）。

**修复**：
- ③ `next.config.ts` `bodySizeLimit: "8MB"`（单图 5MB 够；**需 prod rebuild + restart**，next.config 构建期读）。
- ④ nginx（`server` 块或上传 location）：

```nginx
client_max_body_size 30m;   # ≥ 4 图全载 body（4×6.67=26.7MB）+ 余量；改完 nginx -s reload
```

- 一致性：③(8MB) ≤ 单图 body(6.67MB)×1 + 余量；④(30m) ≥ 4 图全载(27MB)。或限制单帖图片总大小（如 4 图合计 ≤8MB），③/④ 都不用调大。

**诊断**（看报错定关）：nginx 413 错误页 = ④；action 返回 `{ok:false}`/「图片格式或大小不合法」= ③ 或 MIME；Composer 添加无反应 = ①（5MB 本地滤）。
