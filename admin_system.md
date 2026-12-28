---
title: 后台系统（Admin）— 子系统 SSOT（白名单/权限组/审核/发布/布局）
target: /admin 后台壳 · 活动与新闻管理 + 审核中心（第一期）· 其他模块逐步接入（后续）
date: 2026-12-28
status: 已实现 v1.3（2026-12-28：P0–P3 落地并通过 E2E 验收，见 §十一）
---

# 后台系统（Admin）— 子系统 SSOT

> 作用等同 `plan.md` / `user_system.md` / `events_system.md`。
> 第一期范围（用户 2026-12-28 六点）：①沿用现有用户系统 + 白名单 + 权限；②先做活动页后台；③经典左右布局；
> ④审核 + 预览，通过后上线；⑤发布/上线流程（不重编译整站）；⑥权限组批量授权。
> 其他前端板块（攻略、地图、论坛、首页新闻等）后续按同一套壳与权限模型逐步接入。

---

## 一、定位与范围

### 1.1 第一期做什么

| # | 能力 | 说明 |
|---|---|---|
| 1 | 后台用户 = 站内用户 + 白名单 | 不新建账号体系；`admin_user` 表引用 `user_info.id`；`user_info.role` 不再作为后台判断依据 |
| 2 | 活动/新闻后台 | 列表、新建、编辑、提交审核、审核通过/驳回、下线（归档）、草稿删除 |
| 3 | 左右式布局 | 左：分组菜单（可折叠）；右：顶栏 + 功能区；独立于公开站 Nav/Footer |
| 4 | 审核 + 预览 | 审核人可预览「上线后的样子」；通过后才进入公开 `/events` |
| 5 | 发布不重编译 | 内容存 DB + 数据层 `"use cache"` + 标签失效（`updateTag`），发布即生效；图片走 `/uploads` nginx 直出 |
| 6 | 权限组 | 用户 → 组（多对多）→ 权限（多对多）；有效权限 = 各启用组的并集；组可批量授权 |

### 1.2 第一期明确不做

- 其他板块（攻略 / 地图 / 论坛 / 首页新闻 / 用户管理）的后台——壳与权限模型预留扩展位，不实现页面。
- 站内投稿与投票的审核队列（`events_system.md` §五 第二期，随投稿功能一起做；审核表模型已兼容：`admin_revision.target_type` 可扩展）。
- 富文本编辑器（正文先用 textarea + 纯文本分段，与现有 `splitParagraphs` 渲染一致）；图片裁切/多图库。
- 独立后台域名/端口（同站 `/admin` 路由组；如需隔离后续加 nginx 层）。
- 操作回滚（历史版本对比）——审计日志记录字段差异即可，完整版本历史留后续。

### 1.3 路由总览

| 路由 | 页面 | 所需权限 | 阶段 |
|---|---|---|---|
| `/admin` | 重定向 → `/admin/events` | `admin.access` | P0 |
| `/admin/events` | 活动管理列表 | `events.view` | P1 |
| `/admin/events/new` | 新建活动 | `events.edit` | P1 |
| `/admin/events/[id]` | 编辑活动（草稿/修改申请） | `events.edit` | P1 |
| `/admin/news` | 新闻管理列表 | `events.view` | P1 |
| `/admin/news/new` · `/admin/news/[id]` | 新建 / 编辑新闻 | `events.edit` | P1 |
| `/admin/media` | 图片库（上传 / 浏览 / 复制 URL） | `events.view`（上传另需 `events.edit`） | P3 |
| `/admin/reviews` | 审核中心（待审核队列 + 已处理） | `events.review` | P1 |
| `/admin/preview/activity/[id]` | 活动上线效果预览（草稿/待审修改） | `events.view` | P1 |
| `/admin/preview/news/[id]` | 新闻上线效果预览 | `events.view` | P1 |
| `/admin/system/admins` | 管理员白名单 | `system.admins` | P2 |
| `/admin/system/groups` | 用户组与权限矩阵 | `system.groups` | P2 |
| `/admin/audit` | 审计日志 | `system.audit` | P2 |

---

## 二、总体架构与路由组织

### 2.1 路由组重构（必做前置）

现状：`src/app/layout.tsx` 的 `<UserProvider>` 全局渲染公开站 `Nav`（sticky header + Suspense）。后台不能带公开站 Nav，因此按 Next 规范拆路由组：

```
src/app/
  layout.tsx            # 只保留 <html><body> + 字体 + 主题脚本 + globals.css（不动）
  (site)/
    layout.tsx          # <UserProvider>{children}</UserProvider>（公开站 Nav）
    page.tsx            # 首页（原 src/app/page.tsx）
    events/ forum/ guides/ leveling/ maps/ topic/ u/ search/ login/ recover/ account/   # 原样 git mv 进来
  (admin)/
    admin/
      layout.tsx        # 后台守卫 + <AdminShell>（无公开站 Nav/Footer）
      page.tsx          # redirect("/admin/events")
      events/ news/ reviews/ preview/ system/ audit/
```

- URL 全部不变（路由组不参与路径）；`git mv` 后无需改 import（`@/` 别名）。
- 公开页的 `NavPath` 事件高亮、`proxy.ts`、PPR 行为不受影响。
- 后台路由天然不带公开站 Nav，且 `(admin)/admin/layout.tsx` 只做后台守卫与壳。

### 2.2 守卫链路（三层）

1. **proxy.ts（乐观层）**：matcher 增加 `"/admin/:path*"`（`*` 连 `/admin` 根路径一起命中，正是需要的）；仅判断 cookie 是否存在 → 无则 302 `/login?next=<path>`。不在 proxy 查 DB/Redis。
2. **`(admin)/admin/layout.tsx`（页面层）**：`getSessionUserId()` → `getAdminContext()`；非白名单/被禁用 → `redirect("/?admin=denied")`（或 403 页）；已登录但无 `admin.access` 同理；按当前路由所需权限在**各页面/各 action** 再校验（layout 不感知子路由）。
3. **DAL / Server Action（写层，权威）**：每个写操作第一行 `const ctx = await requirePermission("events.edit")`（内部：会话 → 白名单 active → 权限并集）；读操作 `requirePermission("events.view")`。**不是只隐藏按钮**。
4. **撤销即时性**：白名单/组变更下一次请求即生效（每次校验直查 DB，无长缓存；单请求内用 React `cache()` 去重）。

### 2.3 导航高亮（cacheComponents 约束）

后台壳是 layout 级客户端组件，不能用 `usePathname`（`CLIENT_HOOK_DYNAMIC`）。沿用站内既有方案：每个后台页面挂 `<NavPath path="/admin/events" />`（或改名 `ActivePath` 复用），`AdminShell` 监听 `aion2:nav-active` 切换菜单高亮；菜单数据来自服务端下发的 `menu`（按权限过滤后的可见项）。

---

## 三、界面布局（#3）

**表面类型 = 工具页**（`DESIGN.md` 四类表面之一）：信息密度优先、无营销氛围、无呼吸区；令牌全部走 `globals.css` 语义变量（abyss/gold/ink + 状态色），深浅双主题自动适配。

```
┌──────────────┬──────────────────────────────────────────────────────┐
│ SIDEBAR 232px│ TOPBAR 56px  [面包屑 / 页面名]      [主题切换] [用户▾] │
│ ┌──────────┐ ├──────────────────────────────────────────────────────┤
│ │ AION2    │ │                                                      │
│ │ 后台     │ │  功能区：标题 + 主操作 → 筛选条 → 表格/表单/队列      │
│ └──────────┘ │                                                      │
│ 内容          │                                                      │
│  活动管理  ●  │                                                      │
│  新闻管理     │                                                      │
│ 审核          │                                                      │
│  审核中心  ③  │                                                      │
│ 系统          │                                                      │
│  管理员       │                                                      │
│  用户组       │                                                      │
│  审计日志     │                                                      │
│ ───────────  │                                                      │
│  ← 返回前台   │                                                      │
└──────────────┴──────────────────────────────────────────────────────┘
```

- **左侧菜单**：`bg-abyss-deep` + `border-r border-line`；分组标题为 `text-[11px] uppercase tracking-[0.18em] text-ink-faint`；菜单项 36px 高，激活态左侧 2px 金色竖线 + `text-ink` + 底 `surface`；「审核中心」带待审数量角标（`bg-gold text-on-gold` 数字，0 不显示）。底部固定「← 返回前台」。
- **右侧顶栏**：左面包屑（`内容 / 活动管理`，末级 `text-ink`，上级 `text-ink-dim`）；右：主题切换（复用 `ThemeToggle`）、用户菜单（用户名 + 所属组标签；下拉：返回前台 / 退出登录）。移动端/窄屏（`<lg`）侧栏收成抽屉（汉堡按钮，遮罩关闭）。
- **功能区**：`max-w-[1200px]`，`px-6 py-6`；页头（h1 20px `font-display` 可不用——工具页用 Geist 600 20px + 说明 13px `ink-dim` + 右侧主按钮金色）；筛选条（状态 chips + 搜索 + 分类下拉，全部 32px 高、`surface-2` 底、`border-line`）；表格容器 `bg-surface border border-line rounded-xl`，行 hover `surface-2`，表头 12px `ink-faint`。
- **状态徽章**（两主题对比达标）：`已上线` jade / `待审核` gold / `草稿` ink-dim / `已驳回` ember / `已下线` ink-faint；活动阶段 `进行中` jade / `即将开始` azure / `已结束` ink-faint（与公开页一致）。
- **审核中心**：两栏（左队列 320px 可滚动列表 + 右预览区 `iframe`/内嵌预览页），选中队列项右侧即时展示预览；底部固定操作条（通过 / 驳回→必填理由弹窗）。窄屏：队列与预览上下切换。
- **设计稿**：`docs/admin-design.html`（含 活动管理列表 / 审核中心+预览 / 用户组权限矩阵 三屏切换 + 深浅主题）。

---

## 四、用户与权限模型（#1 / #6）

### 4.1 模型总览

```
user_info (现有站内用户, status='active')
   │ 1
   ▼ 0..1   admin_user（白名单：user_id PK, title, status active/disabled）
   │ 1
   ▼ n      admin_group_member (group_id, user_id)
   │ n
   ▼ 1      admin_group（name, description, is_system）
   │ 1
   ▼ n      admin_group_permission (group_id, permission)
```

- **白名单 = 唯一准入**：`admin_user` 有行且 `status='active'` 且 `user_info.status='active'` 才能进后台；没有行 = 普通站内用户。`user_info.role` 保留不动，不再参与后台鉴权（避免两处真相）。
- **组是授权的唯一载体**：不给用户直接挂权限（避免「组 + 个人」双轨混乱）；单人授权 = 建一个单人组或挂到现成组。
- **超级管理员组**：`admin_group.is_system=1`（固定 id=1，`name='超级管理员'`），权限 = 全部（含未来新增权限，代码里 `isSuper → 恒通过`）；不可改名/删除/改权限；至少保留 1 名 active 成员（移除/禁用最后一名超管时拒绝并提示）。
- **有效权限** = 用户所属全部启用组（组本身无启用开关，删组即失权）的权限并集；`admin.access` 为进入后台的基线权限（所有默认组都带）。
- **首次引导与救急**：CLI `npm run admin:grant -- <username> [--super]`（按 `user_info.username` 查人，写 `admin_user` + 加入指定组/超管组，幂等，写审计）；`npm run admin:revoke -- <username>`。用于初始化第一位超管、以及误删全部管理员时救急。

### 4.2 权限清单（单源 = `src/lib/admin/permissions.ts`）

| key | 说明 | 默认授予组 |
|---|---|---|
| `admin.access` | 进入后台（基线） | 全部默认组 |
| `events.view` | 查看活动/新闻后台列表、详情、预览 | 编辑 / 审核员 / 超管 |
| `events.edit` | 新建、编辑、保存草稿、提交审核、撤回 | 编辑 / 超管 |
| `events.review` | 审核通过 / 驳回（不可审自己提交的，见 §5.4） | 审核员 / 超管 |
| `events.publish` | 直接上线 / 下线（归档）/ 删除草稿（紧急通道，跳过审核） | 超管 |
| `system.admins` | 管理员白名单增删 / 禁用 | 超管 |
| `system.groups` | 用户组与权限配置 | 超管 |
| `system.audit` | 审计日志查看 | 超管（可按需给只读组） |

默认组（迁移时写入）：

| 组 | 权限 | 用途 |
|---|---|---|
| 超级管理员（is_system） | 全部（含未来新增） | 系统管理员 |
| 内容编辑 | `admin.access` `events.view` `events.edit` | 运营写稿、提交审核 |
| 审核员 | `admin.access` `events.view` `events.review` | 审核内容、把关上线 |

### 4.3 鉴权实现（`src/lib/admin/auth.ts`）

```ts
export type AdminContext = {
  user: SessionUser;              // 复用 getSessionUser()
  admin: { title: string; isSuper: boolean; groups: { id: number; name: string }[] };
  permissions: ReadonlySet<AdminPermission>;   // 并集；isSuper 时恒含全部
};

export const getAdminContext = cache(async (): Promise<AdminContext | null> => { ... });
export async function requireAdmin(): Promise<AdminContext>;            // 页面用：无 → redirect
export async function requirePermission(p: AdminPermission): Promise<AdminContext>; // action 用：无 → throw/返回 {ok:false, code:"FORBIDDEN"}
```

- 查询：`admin_user`（active）→ `admin_group_member JOIN admin_group` → `admin_group_permission`（3 条 SQL，或 1 条 JOIN）；单请求内 `cache()` 去重。
- 页面层无权限 → 403 页（后台壳内提示「无权限访问该页面」+ 返回有权限的首页）；action 层 → `{ ok:false, error:"无权限" }`（不抛裸异常，客户端可提示）。
- 审计：所有写 action 成功后写 `admin_audit_log`（操作人、动作、对象、摘要、detail JSON、IP 取 `getRequestMeta()`）；失败/越权尝试也记一条 `denied`（可选，防探测）。

### 4.4 权限矩阵（第一期）

| 操作 | 编辑 | 审核员 | 超管 |
|---|---|---|---|
| 查看活动/新闻列表、预览草稿 | ✓ | ✓ | ✓ |
| 新建/编辑/保存草稿/提交审核/撤回 | ✓ | — | ✓ |
| 审核通过 / 驳回 | — | ✓（非本人提交） | ✓（非本人提交；`ADMIN_ALLOW_SELF_REVIEW=1` 可放开） |
| 直接上线 / 下线 / 删除草稿 | — | — | ✓ |
| 白名单 / 用户组 / 审计日志 | — | — | ✓ |

---

## 五、内容审核与上线流程（#4）

### 5.1 状态机

内容行状态（`event_activity.status` / `event_news.status`，varchar(16) 无需改结构，仅扩展枚举常量）：

```
           ┌─────────── 撤回 ───────────┐
           ▼                            │
 [draft 草稿] ──提交──▶ [pending 待审核] ──通过──▶ [published 已上线] ──下线──▶ [archived 已下线]
           ▲                  │                       │  ▲                          │
           └──修改重提──────── [rejected 已驳回]       │  └────── 恢复上线 ──────────┘
                              （驳回必填理由）          │
                                                      └─ 编辑 → 产生 admin_revision(pending)，线上不变
```

- 公开页永远只读 `status='published'`（`getEventsPageData` 现状已过滤），草稿/待审/驳回/归档行绝不外泄。
- **新建**：保存草稿（行 `draft`）→ 提交审核（行 `pending`，同时建 `admin_revision(action='create', status='pending', payload=全字段)`）→ 审核通过 → 行 `published` + revision `approved`；驳回 → 行 `rejected` + revision `rejected`（可改后重提）。
  - 统一用 `admin_revision` 承载「待审内容」：**新建、修改走同一条队列**，审核中心只看 revision 表。
- **修改已上线内容**：编辑页保存 → 不直接改行，写 `admin_revision(action='update', status='pending', payload, base_updated_at=行.updated_at)`；同一 `(target_type,target_id)` 同时只允许一条 `pending`（事务内 `SELECT ... FOR UPDATE` 校验，已有则更新该 revision 的 payload）。线上继续显示旧版本，直到审核通过才把 payload 应用到内容行（行仍 `published`，`updated_at` 刷新）。
  - 冲突检测：审核通过时比对 `行.updated_at <=> revision.base_updated_at`，不一致（期间被别的方式改过）→ 标记 `conflict`，要求重新提交（防止静默覆盖）。
  - 驳回：revision → `rejected` + `review_note`，内容行不变；编辑页重新加载时读最新 `rejected` revision 的 payload 继续改。
- **下线 / 恢复**：`published → archived`（公开页消失，详情链接失效→404/提示）；`archived → published` 需 `events.publish`。
- **删除**：仅 `draft` / `rejected` 且无 revision 引用时可物理删除；`published` / `archived` 只下线不删（保留审计）。

### 5.2 审核对象：`admin_revision`（通用化）

字段：`id, target_type('activity'|'news'|…), target_id, action('create'|'update'), payload(json 全字段), base_updated_at, status('pending'|'approved'|'rejected'|'withdrawn'|'conflict'), submitted_by, submitted_at, reviewed_by, reviewed_at, review_note, applied_at`。

- 通用化目的：后续攻略/地图/论坛帖接入时同一套审核队列与预览框架，只需新增 `target_type` 与渲染器。
- 提交人撤回：`pending → withdrawn`（仅提交人本人，或 `events.publish` 代操作）。
- 自审限制：`reviewed_by === submitted_by` 默认禁止（超管同样受限），除非 `ADMIN_ALLOW_SELF_REVIEW=1`；放开时审计 `review_note` 自动加 `[自审]` 前缀并记 `self_review: true`。

### 5.3 预览（审核时看「上线后的样子」）

- 路由：`/admin/preview/activity/[id]`、`/admin/preview/news/[id]`（需 `events.view`）。
- **数据来源**：`getAdminPreview(type, id)` —— 直查库（不走 `"use cache"`，强制动态 `await io()`）；若存在 `pending` revision → 用 revision.payload 覆盖行数据；否则用行当前数据。即：草稿行预览 = 行本身；已上线修改预览 = 待审新版本。
- **渲染复用公开页组件**：把 `ActivityShowcase` 拆出可复用卡件（主推卡 `ActivityHeroCard` / 侧卡 `ActivitySideCard` / 往期卡 `ActivityPastCard` / 说明弹窗内容 `ActivityDetail`），把 `NewsSection` 拆出（置顶卡 `NewsPinnedCard` / 列表行 `NewsRow` / 全文 `NewsArticle`）；公开页与预览页用同一组件、同一份令牌，预览页只是换了数据源和外壳。
- 预览页顶部固定条（`sticky top-0`，`bg-gold/10 border-b border-gold/30`）：「预览模式 · 未上线内容 · 审核通过后才会出现在 /events」+ 左侧「← 返回审核中心」+ 右侧「通过 / 驳回」（有 `events.review` 时显示）。页面底部可加说明弹窗内容展开（活动 description 全文；新闻正文全文）。
- 审核中心：左侧队列（活动新建 / 新闻新建 / 活动修改 / 新闻修改，按提交时间升序，标「新建」「修改」与提交人）；右侧 `iframe src="/admin/preview/..."`（同源，带会话 cookie，自动过守卫）；操作条「通过」「驳回」（弹窗必填理由）。

### 5.4 并发与一致性

- 审核通过 = 单事务：锁内容行（`FOR UPDATE`）→ 校验 revision 仍 `pending` 且 `base_updated_at` 匹配 → 应用 payload 到内容行（活动：若 `is_featured=1` 同时把其它活动 `is_featured=0`；`slug` 唯一冲突则报错回滚）→ revision `approved` + `reviewed_by/at/applied_at` → 写审计 → 提交后 `updateTag("events")`。
- 事务外不做 `updateTag`（避免失败已失效/成功未失效）；`updateTag` 失败只记日志（最坏情况：等 `revalidate` 周期自动刷新）。
- 列表页并发编辑：保存 revision 前检查 `base_updated_at` 与库中行一致，不一致提示「内容已被更新，请刷新后重试」。

---

## 六、发布与缓存：如何不重编译整站就更新内容（#5 讨论）

### 6.1 约束与事实

- 本站 `cacheComponents: true` + `partialPrefetching: true`（Next 16.5）；`/events` 当前是 ◐ PPR：静态壳 + Suspense 内 `await io()` 后每请求查库（`getEventsPageData` 5 条并行 SQL）。
- 内容更新有三类：**文字/状态/排序**（DB 行）、**封面图**（静态文件）、**结构/模板**（代码）。第三类本来就需要发布；用户关心的是前两类能否不重新 `next build` + 重启。
- 封面图（P3 已实现，见 §11.4）：沿用既有 `public/uploads/` + nginx `location ^~ /uploads/` 直出（2026-12-10 部署包），上传即生效、不进 git、不触发构建；上传走 `src/lib/admin/upload.ts`（`src/lib/weibo/upload.ts` 同款管线：MIME/格式/5MB 校验 + sharp WebP 重编码 + 缩略图，存 `uploads/events/`），后台只存相对 URL。

### 6.2 方案对比（只针对「DB 内容 → 公开页」）

| 方案 | 机制 | 发布后生效 | 每请求 DB | CDN/静态化 | 复杂度 | 风险 |
|---|---|---|---|---|---|---|
| **A 维持现状** | 每请求查库（`io()` + 5 SQL） | 即时 | 每次 5 条 SQL | 无 | 最低（0 改动） | 流量上来后 DB 压力线性增长；无缓存层可利用 |
| **B 数据层缓存 + 标签失效（推荐）** | `"use cache"` 包住 `getEventsPageData`，`cacheTag("events")` + `cacheLife({stale:60,revalidate:300,expire:3600})`；后台通过/发布/下线后 `updateTag("events")` | **即时**（下次请求即重建）；时间边界最多滞后 `revalidate`=5min | 命中缓存时 0；每 5min 或失效后 1 次 | Next 数据缓存（进程内 + 磁盘）；未来加 CDN 仍需 C | 低（1 个函数 + 1 行失效调用） | 缓存失效漏调 → 最坏 5min 自动恢复；phase 派生有 ≤5min 滞后 |
| **C 整页静态化（ISR / 预渲染）** | 公开页整体可预渲染（去掉 `io()`，缓存数据进 App Shell）；构建时生成 HTML；发布用 `revalidateTag("events","max")` 或 `updateTag` 触发后台再生成 | 秒级（stale-while-revalidate；`updateTag` 立即） | 0 | 整页静态 HTML，可上 CDN/nginx 缓存 | 中（构建期需连 DB；时间派生与倒计时需客户端接管；预览/草稿路径要隔离） | 构建环境依赖 DB；时间敏感内容陈旧；调试复杂 |
| D 独立内容服务 / JSON 文件 + 前端拉取 | 后台写对象存储 JSON，前端 `fetch` | 即时 | 0 | 强 | 高（多一套发布链路、鉴权、版本） | 过度设计 |
| E 改完重新构建 | `next build` + 重启 | 分钟级 | — | — | 运维重 | 用户明确排除 |

### 6.3 推荐：B（数据层缓存 + 标签失效），C 作为后续升级路径

```ts
// src/lib/events/dal.ts
import { cacheLife, cacheTag } from "next/cache";

export async function getEventsPageDataCached(): Promise<EventsPageData> {
  "use cache";
  cacheTag("events");                                // 单 tag；量大再拆 events:activity / events:news
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  return getEventsPageData();                        // 内部 nowCst() 在缓存填充时求值（"use cache" 内允许）
}
```

- 公开页：`EventsContent` 改调 `getEventsPageDataCached()`；**保留 `await io()`**（保持 ◐ PPR 流式壳 + 运行期填充缓存，`next build` 不依赖 DB；缓存命中时请求零 DB）。`<Suspense fallback={<EventsSkeleton/>}>` 不变。
- 后台写路径（Server Action，Next 16 API）：
  - `approveRevision` / `publishDirect` / `archive` / `deleteDraft` 在事务提交后调用 **`updateTag("events")`**（Server Action 专用，立即过期，下一次请求等待新数据；同时触发当前路由刷新）。
  - 若未来从 Route Handler / webhook 触发：`revalidateTag("events", "max")`（stale-while-revalidate）或 `{ expire: 0 }`（阻塞重建）。
  - 单参数 `revalidateTag("events")` 在 Next 16 已弃用（`revalidate-tag-single-arg`），不要用。
- 时间派生：`phase`（进行中/即将开始/已结束）在缓存填充时按当时时刻计算 → 活动开始/结束的切换最多滞后 `revalidate`=300s；倒计时由客户端按 `endAtMs` 重算（已实现），不受缓存影响。若后续不能接受 5min 滞后：把 `phase` 改为客户端从 `startAtMs/endAtMs` 派生（数据里已带），缓存可加长到 `revalidate: 3600`。
- 预览隔离：预览页/后台列表**不走缓存函数**（直查库 + `io()`），所以审核看到的是待审新内容，而公开页读的是已发布缓存；审核通过前公开页不受任何影响。
- 首页等后续接入 DB 的内容共用 tag `events`（`NewsTicker` 等），失效一处全站同步。
- 多实例注意：当前单机 `next start` 无问题；将来多进程/多机需配 `cacheHandlers` 做分布式标签协调（Next 16 文档 `cacheHandlers.md`），届时再上。

### 6.4 升级到 C 的路径（流量上来后）

B → C 只改两处：① `EventsContent` 去掉 `await io()`，让 `"use cache"` 数据参与静态壳预渲染（`/events` 变 ●/◐ 静态页，构建时需能连 DB）；② 发布失效从 `updateTag` 改为 `revalidateTag("events", "max")`（后台非阻塞再生成，用户读旧页直到新页就绪）。标签体系与后台流程完全复用，无需改后台代码。

### 6.5 为什么不选 D / E

- D：后台→内容服务→前端三段链路，对「一周更新几条活动/新闻」的站是纯成本；且已有 DB + Next 缓存足够。
- E：用户明确要避免「改一条新闻就重编译整站 + 重启」；且重启有中断风险。

---

## 七、数据模型（迁移 0006 草案，本期不建表）

> 约定：`datetime(3)` 存 UTC+8 墙钟（U2f）；`DEFAULT CHARACTER SET utf8mb4`；无外键到内容表（`target_id` 为多态引用，靠应用层保证）；FK 仅指向 `user_info` / 管理表自身。

```sql
-- 管理员白名单（站内用户 + 白名单 = 后台用户）
CREATE TABLE `admin_user` (
  `user_id` int unsigned NOT NULL,
  `title` varchar(64) NOT NULL DEFAULT '',              -- 岗位/备注
  `status` varchar(16) NOT NULL DEFAULT 'active',       -- active / disabled
  `granted_by` int unsigned NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT `admin_user_pk` PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_admin_user_user` FOREIGN KEY (`user_id`) REFERENCES `user_info` (`id`) ON DELETE CASCADE,
  KEY `idx_admin_user_status` (`status`)
) DEFAULT CHARACTER SET utf8mb4;

-- 权限组
CREATE TABLE `admin_group` (
  `id` int unsigned AUTO_INCREMENT NOT NULL,
  `name` varchar(64) NOT NULL,
  `description` varchar(255) NOT NULL DEFAULT '',
  `is_system` tinyint unsigned NOT NULL DEFAULT 0,      -- 1 = 超级管理员组（全权限，不可删改）
  `created_by` int unsigned NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT `admin_group_pk` PRIMARY KEY (`id`),
  CONSTRAINT `uk_admin_group_name` UNIQUE (`name`)
) DEFAULT CHARACTER SET utf8mb4;

-- 组成员（用户 × 组）
CREATE TABLE `admin_group_member` (
  `group_id` int unsigned NOT NULL,
  `user_id` int unsigned NOT NULL,
  `added_by` int unsigned NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT `admin_group_member_pk` PRIMARY KEY (`group_id`, `user_id`),
  KEY `idx_agm_user` (`user_id`),
  CONSTRAINT `fk_agm_group` FOREIGN KEY (`group_id`) REFERENCES `admin_group` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_agm_user` FOREIGN KEY (`user_id`) REFERENCES `admin_user` (`user_id`) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4;

-- 组权限（permission 单源 = src/lib/admin/permissions.ts）
CREATE TABLE `admin_group_permission` (
  `group_id` int unsigned NOT NULL,
  `permission` varchar(64) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT `admin_group_permission_pk` PRIMARY KEY (`group_id`, `permission`),
  CONSTRAINT `fk_agp_group` FOREIGN KEY (`group_id`) REFERENCES `admin_group` (`id`) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4;

-- 审核单（新建 / 修改 统一队列；payload = 提交时的全字段快照）
CREATE TABLE `admin_revision` (
  `id` int unsigned AUTO_INCREMENT NOT NULL,
  `target_type` varchar(24) NOT NULL,                   -- activity / news /（后续 guide、map…）
  `target_id` int unsigned NOT NULL,                    -- 内容表主键（新建时先落 draft 行再挂）
  `action` varchar(16) NOT NULL DEFAULT 'update',       -- create / update
  `payload` json NOT NULL,
  `base_updated_at` datetime(3) NULL,                   -- 编辑所基于的内容行版本（冲突检测）
  `status` varchar(16) NOT NULL DEFAULT 'pending',      -- pending / approved / rejected / withdrawn / conflict
  `submitted_by` int unsigned NOT NULL,
  `submitted_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `reviewed_by` int unsigned NULL,
  `reviewed_at` datetime(3) NULL,
  `review_note` varchar(500) NOT NULL DEFAULT '',
  `applied_at` datetime(3) NULL,
  CONSTRAINT `admin_revision_pk` PRIMARY KEY (`id`),
  KEY `idx_revision_queue` (`status`, `target_type`, `submitted_at`),
  KEY `idx_revision_target` (`target_type`, `target_id`, `status`)
) DEFAULT CHARACTER SET utf8mb4;

-- 审计日志
CREATE TABLE `admin_audit_log` (
  `id` bigint unsigned AUTO_INCREMENT NOT NULL,
  `actor_id` int unsigned NOT NULL,
  `action` varchar(48) NOT NULL,                        -- activity.create / revision.approve / group.permission.set …
  `target_type` varchar(24) NOT NULL DEFAULT '',
  `target_id` int unsigned NULL,
  `summary` varchar(255) NOT NULL DEFAULT '',
  `detail` json NULL,
  `ip` varchar(45) NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT `admin_audit_log_pk` PRIMARY KEY (`id`),
  KEY `idx_audit_actor` (`actor_id`, `created_at`),
  KEY `idx_audit_target` (`target_type`, `target_id`)
) DEFAULT CHARACTER SET utf8mb4;
```

**对既有表的改动**：`event_activity` / `event_news` 结构不改（`status` 为 varchar(16)，扩展枚举值即可）；枚举单源 `src/lib/events/constants.ts` 的 `CONTENT_STATUSES` 扩为 `draft | pending | rejected | published | archived`。可选（建议）：内容表加 `created_by` / `updated_by` int unsigned NULL 记录最后编辑人——`ALTER TABLE` 两条，P1 前定。

**初始化种子**（迁移或脚本）：超管组（id=1, is_system=1）、内容编辑组、审核员组及各自 `admin_group_permission`；第一位超管由 `npm run admin:grant -- <username> --super` 指定。

---

## 八、实施计划

| 阶段 | 内容 | 交付 |
|---|---|---|
| **P0 基座** | 迁移 0006 + schema + `permissions.ts`/`auth.ts` + `admin:grant`/`admin:revoke` CLI + 路由组重构（`(site)`/`(admin)`）+ `proxy` 加 `/admin/:path*` + `AdminShell`（侧栏/顶栏/菜单/主题/用户菜单/移动抽屉）+ `/admin` 重定向 | 能登录进 `/admin/events`（空壳 + 权限拦截生效） |
| **P1 内容 + 审核** | 活动/新闻列表（筛选/搜索/状态/阶段/操作）+ 表单（zod 校验：slug 格式、时间窗口、分类枚举、字数）+ 保存草稿/提交/撤回/审核通过/驳回/下线/恢复/删除草稿 + `admin_revision` 事务 + 审核中心（队列 + iframe 预览）+ 预览页（拆共享卡件）+ 审计日志写入 + 数据层缓存（`getEventsPageDataCached` + `updateTag("events")`） | 完整「编辑 → 审核 → 预览 → 上线 → 公开页生效」闭环 |
| **P2 系统管理** | 管理员白名单页（按用户名搜索站内用户添加、禁用/启用、移除）+ 用户组页（组 CRUD、成员管理、权限矩阵勾选）+ 审计日志页（筛选） | 权限全部可在后台操作，无需 CLI（CLI 仅救急） |
| **P3 后续** | 攻略/地图/论坛/首页新闻接入；投稿审核队列；Dashboard 概览；版本历史 | — |

---

## 九、验收与运维

- 质量门禁：`npm run lint && npx tsc --noEmit && npm run build`；`npx @google/design.md lint DESIGN.md`（令牌改动时）；后台 1440 / 390 截图基线存 `docs/admin-baseline/`。
- 权限负向测试：未登录访问 `/admin/*` → 302 `/login?next=…`；已登录非白名单 → 拒绝；白名单但缺权限 → 403；无权限直接 POST action → `FORBIDDEN`；移除白名单/组后下一次请求即失效。
- 审核闭环测试：新建活动（草稿）→ 提交 → 审核中心可见 → 预览显示草稿内容且 `/events` 不显示 → 通过 → `/events` 立即显示（`updateTag` 生效，不重启）→ 编辑已上线活动保存 → 线上仍旧内容、审核中心出现「修改」→ 通过 → 线上变新内容；驳回路径同理（驳回必填理由、线上不变）。
- 缓存测试：发布后首个公开请求即新内容；不发布时 `revalidate` 到期后台刷新；`npm run build` 不因 DB 不可达失败（保留 `io()`）。
- 审计测试：每次写操作产生一条 `admin_audit_log`，含 actor/action/target/summary/ip。
- 迁移：`0006_admin.sql` 一次性迁移（本地 `npm run migrate`）；线上部署包 `scripts/deploy/<date>/` 幂等版（`migrate:admin`），沿用 2026-12-28 部署包写法。

---

## 十、拍板记录（Q1–Q4，2026-12-28）

| # | 问题 | 建议默认 | 结论 |
|---|---|---|---|
| Q1 | 公开页内容更新用哪种机制 | B：数据层 `"use cache"` + `cacheTag("events")` + 发布 `updateTag("events")` | ✅ 采用 B（2026-12-28） |
| Q2 | 已上线内容的修改是否也走审核 | 走审核：`admin_revision(pending)`，线上保持旧版，通过后替换 | ✅ 走审核（2026-12-28） |
| Q3 | 是否允许审核自己提交的内容 | 默认禁止；`ADMIN_ALLOW_SELF_REVIEW=1` 可放开并记审计 | ✅ 默认禁止 + env 放开（2026-12-28） |
| Q4 | 是否保留「直接上线」紧急通道 | 保留：`events.publish` 仅超管组，强制写审计 | ✅ 保留（2026-12-28） |

> 其余细节（路由 `/admin`、左右布局、表结构、权限键命名、预览复用公开组件）按本文执行。
> 说明：内容表 `created_by/updated_by` 本期不加列（操作人由 `admin_audit_log` 记录）；`event_activity` / `event_news` 结构不变。


---

## 十一、实现记录（2026-12-28，P0–P2 已完成）

### 11.1 交付清单

| 层 | 文件 |
|---|---|
| 迁移 / schema | `src/lib/db/migrations/0006_admin.sql`（6 表 + 默认组种子，已 `npm run migrate`）；`src/lib/db/schema.ts` 6 表与常量 |
| 权限与鉴权 | `src/lib/admin/permissions.ts`（8 权限单源）、`auth.ts`（`getAdminContext`/`hasPermission`/`requirePermission`）、`audit.ts`（`logAdminAudit`）、`menu.ts`（菜单 + `visibleMenu`/`adminLandingHref`） |
| 校验与 DAL | `src/lib/events/validation.ts`（zod：slug/时间窗口/分类枚举/链接/字数）、`admin-dal.ts`（列表 / 编辑数据 / 审核队列 / 预览数据 / 审计 / 白名单 / 用户组） |
| 公开页缓存 | `src/lib/events/dal.ts` 新增 `getEventsPageDataCached()`（`"use cache"` + `cacheTag("events")` + `cacheLife({stale:60,revalidate:300,expire:3600})`）；`EventsContent` 改调它 |
| Server Actions | `src/app/actions/admin-events.ts`（保存 / 提交 / 撤回 / 审核通过·驳回 / 直接上线 / 下线 / 删除草稿，含事务、冲突检测、自审限制、`updateTag("events")`、审计）、`admin-system.ts`（白名单 / 用户组 / 权限 / 成员 / 用户搜索） |
| 路由组 | `src/app/(site)/`（公开页 + `<UserProvider>` layout）；`src/app/(admin)/admin/`：`layout.tsx`（守卫）→ `(console)/layout.tsx`（`AdminShell`）包 events / news / reviews / system / audit；`preview/` 独立全屏不套壳；`forbidden/` 落地页；`proxy.ts` matcher 加 `/admin/:path*` |
| 页面 | `/admin`（重定向）、`/admin/events`（列表/新建/编辑）、`/admin/news`（列表/新建/编辑）、`/admin/reviews`（队列 + iframe 预览 + 通过/驳回）、`/admin/preview/{activity,news}/[id]`（复用 `ActivityShowcase`/`NewsSection` + 全文展开 + 预览条）、`/admin/system/admins`、`/admin/system/groups`、`/admin/audit` |
| 组件 | `src/components/admin/`：`AdminShell`、`AdminUi`（Pill/StatusPill/Card/Forbidden/表单样式）、`ContentRowActions`、`ActivityForm`、`NewsForm`、`ReviewDecisionBar`、`AdminsClient`、`GroupsClient` |
| CLI | `scripts/admin-grant.ts` + npm scripts `admin:grant` / `admin:revoke`（`--super` / `--group=id|组名` / `--title=` / `--dry-run`，幂等、回读核验、写审计） |

### 11.2 验收记录

- 质量门禁：`npm run lint`（0 error / 0 warning）、`npx tsc --noEmit`（0 error）、`npm run build` 通过（`/events` ◐ PPR，`/admin/*` 动态）。
- CLI：`admin:grant -- smoke_u6test --super --title=测试超管` 成功（回读组 `[1:超级管理员]`）；`--dry-run` 正常。
- E2E（Playwright，dev 服务器，28/28 通过，console 零错误）：
  1. 未登录 `/admin/events` → 302 `/login?next=/admin/events`；非白名单用户 → `/?admin=denied`；审核员访问 `/admin/system/admins` → 403 提示；审核员侧栏无系统菜单、列表无编辑按钮。
  2. 超管新建活动 → 保存并提交 → 待审核；公开 `/events` 不含待审内容。
  3. 自审禁止：自己提交的审核单提示「自己提交的内容需由其他审核人处理」且按钮禁用。
  4. 审核员（组=审核员，非超管）审核中心 iframe 预览显示待审内容 → 通过并上线 → 公开 `/events` **立即**出现新活动（`updateTag("events")` 生效，未重启/未重编译）。
  5. 已上线活动修改 → 线上保持旧版（列表出现「修改待审」标签）→ 审核员通过 → 公开页变为新内容。
  6. 驳回：未填理由被拦截；填写理由后驳回 → 内容行 `rejected`，编辑页显示驳回理由，公开页不出现。
  7. 用户组：新建 → 删除 UI 闭环通过；审计日志包含 `revision.approve` / `revision.reject`。
  8. 390 视口无横向溢出。
- 截图基线：`docs/admin-baseline/`（01 活动列表 1440 深/浅、02 审核中心+预览、03 驳回后编辑页、04 用户组权限矩阵、05 管理员、06 审计日志、07 活动列表 390）。

### 11.3 已知边界 / 后续

- 封面图仍手填 URL（站内 `/assets/...` 或 `/uploads/...`）；图片上传（`/uploads/events/` WebP 重管线）与媒体库留 P3。
- 直接上线 / 下线 / 删除草稿仅超管组（`events.publish`）；已上线内容不可物理删除，只能下线。
- `ADMIN_ALLOW_SELF_REVIEW=1` 可放开自审（审计 note 自动加 `[自审]` 前缀）；默认禁止。
- 线上部署需另出幂等部署包 `scripts/deploy/<date>/migrate.ts`（`migrate:admin`，建 6 表 + 默认组种子，沿用 2026-12-28 部署包写法），上线前执行。
- 本地 dev 库已通过 CLI 授权：`smoke_u6test`（超管）、`点点西大王`（审核员），仅用于开发验证。


### 11.4 P3 后台图片上传（2026-12-28）

| 层 | 文件 |
|---|---|
| 存储核心 | `src/lib/admin/upload.ts`：`uploadEventImage(buffer, mime?)`（≤5MB、MIME ∈ jpeg/png/webp/gif、sharp metadata 格式校验、≤1920px WebP q82 原图 + ≤400px `.thumb.webp` q78、目录 0755 / 文件 0644 供 nginx worker 读取）、`listEventImages()`（仅认 `YYYYMM/<16hex>.webp`，按 mtime 倒序，最多 120 张） |
| Server Actions | `src/app/actions/admin-upload.ts`：`uploadEventImageAction(formData)`（`events.edit` + 写审计 `admin.image.upload`）、`listEventImagesAction()`（`events.view`） |
| 表单控件 | `src/components/admin/ImageUploadField.tsx`：URL 手填 + 上传 + 图库弹窗选择 + 封面预览，已接入 `ActivityForm` / `NewsForm`（按 `canEdit` 控制上传按钮），**上传成功自动回填 URL** |
| 图片库页 | `src/app/(admin)/admin/(console)/media/page.tsx` + `src/components/admin/MediaLibrary.tsx`；菜单「内容 / 图片库」（`events.view`，图标 `media`） |

**验收（Playwright，11/11 通过，console 零错误）**：
- 非白名单访问 `/admin/media` → `/?admin=denied`；
- 图片库上传 JPG → 返回 `/uploads/events/YYYYMM/<hex>.webp` 且 200 `image/webp`，缩略图 `.thumb.webp` 200；
- 非法 MIME（`text/plain`）与超 5MB 文件均被拒绝并返回明确提示；
- 活动表单内上传 PNG → 自动填 URL + 显示封面预览；图库弹窗选择图片回填 URL；
- 保存提交 → 审核员通过 → 公开 `/events` 立即显示新活动与其上传封面 URL（图片可访问、WebP）；
- 侧栏出现「图片库」入口。
- 附带修复：`ReviewDecisionBar` 的「自审确认框」仅在 `isSelf && allowSelf` 时弹出（此前开启自审开关后审核他人内容也会误弹确认框）。
- 截图基线：`docs/admin-baseline/08-media-library-1440.png`、`09-form-uploaded-1440.png`、`10-media-picker-1440.png`。
- 线上部署：只需确保 nginx `location ^~ /uploads/` 已指向 `public/uploads/`（2026-12-10 部署包已配），上传目录 `public/uploads/events/` 自动创建；无新增 DB 表 / 迁移。
