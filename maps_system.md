---
title: 地图系统（Maps）— 子系统 SSOT（规划与实施）
target: M0–M2 MVP（世界地图 + 隐藏方块）
date: 2026-12-25
status: 规划完成，待拍板 Q1–Q5 后启动 M0
---

# 地图系统（Maps）— 子系统 SSOT

> 作用等同 `plan.md` / `user_system.md` / `vblog_system.md`：承载地图系统的规划与实施。
> 全站 SSOT = `plan.md`；用户系统 = `user_system.md`；微博系统 = `vblog_system.md`；**地图系统 = 本文**。
> 本模块与用户系统 / 微博系统**无耦合**：不建表、不用 Redis / 会话 / Server Action；纯静态数据 + 浏览器 `localStorage`。

---

## 一、定位与目标

### 1.1 定位

站点「资料工具层」新增 **地图（Maps）** 模块，参考站为 **aion2hub.com/maps**（两块都要）：

| 路由 | 名称 | 参考站 | 形态 |
|---|---|---|---|
| `/maps` | 世界地图（World Map） | https://aion2hub.com/maps | 工具页：交互式大地图 + 筛选/搜索/追踪 |
| `/maps/hidden-cubes` | 隐藏方块（Hidden Cubes） | https://aion2hub.com/maps/hidden-cubes | 资料页：区域入口 + 奖励图鉴 + FAQ |

目标：让玩家「打开就能查」——按区域看全量标记（地点 / 收集物 / 采集 / 怪物 / NPC）、按类型筛选、搜索定位、勾选已收集、从隐藏方块专题直达对应地图并只看方块。

### 1.2 MVP 功能清单（裁剪后）

| # | 功能 | 说明 | 参考站对应 |
|---|---|---|---|
| F1 | 8 张区域地图切换 | 3 阵营 8 图（Elyos 3 / Asmodian 3 / Abyss 2），KR/TW 来源图打标 | 左侧 World 选择器 |
| F2 | 瓦片地图渲染 | 1024px WebP 瓦片按网格拼接；拖拽 / 滚轮 / 双指缩放 / 重置视图 | Leaflet 视口 |
| F3 | 分类筛选 | 5 大类（地点/收集物/采集/怪物/NPC）→ 29 子类，带计数、颜色、图标；可展开/折叠、一键重置 | Markers 面板 |
| F4 | 搜索 | 名称/区域/掉落物模糊搜，下拉前 N 条建议，点击定位并打开弹窗 | 搜索框 |
| F5 | 标记弹窗 | 名称、分类/等级/品阶/族群、立绘（怪物/NPC）、掉落列表（怪物）、完成勾选 | Popup |
| F6 | 已收集追踪 | `localStorage` 按图存 id；进度条 + 「清除记录」；「显示已完成」开关 | Show completed / 进度条 |
| F7 | 区域边界 | 区域多边形虚线 + 区域名标签（开关） | Region borders |
| F8 | 图例 | 族群色（Cogni/Natura/Fera/Special/Varian）、品阶（Named/Elite）、分类色 | 左下 Legend |
| F9 | 隐藏方块专题页 | 172 个方块按 3 区域入口（深链 `?show=hiddenCube`）+ 40 种奖励物品（32 展示）+ FAQ | `/maps/hidden-cubes` |
| F10 | 深链 | `?map=<MapKey>`、`?show=hiddenCube`、`?marker=<id>`；切换地图 `replaceState` 同步 URL | 同左 |

### 1.3 长期挂钩（MVP 不做，留接口）

- **路线规划（Farming route）**：参考站有「选子类 + 选区域 + 从地图中心出发 → 最近邻路径 + 点数/距离/预计时间」，列 M3 可选。
- **数据库联动**：隐藏方块奖励物品（32 个 ID 已知）未来有词条后，卡片按数据驱动链到 `/db/item/[id]`（与首页装备卡同一原则：有词条才出链接）。
- **国服实体中文名**：标记实体名（26,677 条）v1 保留英文原名，类型预留 `nameZh`；后续接入国服/台服客户端数据替换。
- **首页入口**：`ToolsSection` 或资料库分类里加「地图」卡片（M4）。
- **云端同步进度**：登录用户把 `localStorage` 进度同步到账号（可选，需新表，另立项）。

### 1.4 与运营节奏对齐

- 2027.01 MVP 上线前完成地图模块（资料站「地图 · 区域」已在首页统计带占位），作为拉新期的工具型内容入口。
- 国服开测后：以国服客户端数据（区域/怪物/译名）刷新地图数据（重跑同步脚本）。

---

## 二、参考站拆解（2026-12-25 实测）

### 2.1 世界地图 `/maps`

**路由参数**：`?map=<MapKey>`（默认 `World_L_A`）、`?show=<subtypeKey>`（只显示某子类，如 `hiddenCube`）、`?marker=<id>`（聚焦某标记）；切换地图/聚焦时 `history.replaceState` 写回 URL。

**8 张地图**（`cols×rows` 为瓦片网格，tile 固定 1024px）：

| MapKey | 名称 | 阵营 | 网格 | 标记数 | 默认显示* | 区域数 | 数据 JSON | 备注 |
|---|---|---|---:|---:|---:|---:|---:|---|
| `World_L_A` | Verteron | Elyos ☀ | 8×8 | 8,421 | 825 | 27 | 1.67 MB | 主图；含 102 隐藏方块 |
| `World_L_B` | Eltnen | Elyos ☀ | 8×8 | 5,195 | 574 | 0 | 0.96 MB | **KR/TW**（v110） |
| `World_L_Starter` | Poeta | Elyos ☀ | 4×4 | 0 | 0 | 0 | ~0 | 新手图，无标记 |
| `World_D_A` | Altgard | Asmodian ☾ | 8×8 | 9,160 | 798 | 26 | 1.82 MB | 主图；含 69 隐藏方块 |
| `World_D_B` | Morheim | Asmodian ☾ | 8×8 | 3,667 | 425 | 0 | 0.67 MB | **KR/TW**（v110） |
| `World_D_Starter` | Ishalgen | Asmodian ☾ | 5×5 | 0 | 0 | 0 | ~0 | 新手图，无标记 |
| `Abyss_Reshanta_A` | Chaotic Lower Reshanta | Abyss ✦ | 4×4 | 221 | 221 | 7 | 32 KB | 200 巨石材料 + 8 命名 Boss |
| `Abyss_Reshanta_B` | Chaotic Middle Reshanta | Abyss ✦ | 2×2 | 13 | 13 | 6 | 4.8 KB | **KR/TW**；含 1 隐藏方块 |

\* 默认显示 = `categories[].defaultOn` 为 true 的分类（location + collection + creature）；gathering / monster / npc 默认关闭。
合计 **26,677 个标记**、**66 个区域**、**317 张瓦片**、**5.03 MB JSON**（去截图字段后 4.78 MB）。

**标记分类与数量（以 Verteron 为例）**：

| 分类 | 子类（key · 数量） | 默认 | 可勾选 |
|---|---|---|---|
| location 地点 | battlefield 22 · occupation 15 · seal 61 · teleport 61 · village 4 | ✅ | ✗ |
| collection 收集物 | hiddenCube 102 · monolithMaterial 560 | ✅ | monolithMaterial ✅ |
| gathering 采集 | Aria/Coriolus/Cypri/Diamond Gemstone/Inina/Kukuru/Mela/Orichalcum Ore/Ruby Gemstone/Sapphire Gemstone/Targena/Yggdrasil Log 共 539 | ❌ | ✗ |
| monster 怪物 | Feral 2241 · Intellect 2519 · Nature 893 · Special 814 共 6,467 | ❌ | ✗ |
| npc | npc 590 | ❌ | ✗ |

**交互清单**：
- 左侧栏：World 地图选择（按阵营分组，KR/TW 小标）→ 搜索框（名称/区域/材料，下拉建议「+N more shown on map」）→ 开关「Show completed」「Region borders」→ 完成度进度条（仅可勾选子类，done/total + Clear）→ Markers 分类树（大类开关 + 展开子类 + 每项计数/图标/色点）→ Reset。
- 地图区：Leaflet `CRS.Simple`；每张瓦片一个 `imageOverlay`（`/api/map-tile/{map}/{map}_{xx}_{yy}.webp`，坐标补零两位）；标记用 `divIcon`（子类图标 + 按 `scale` 缩放）或 `circleMarker`（无立绘怪物/NPC，Canvas 渲染）；有 `por` 的怪物/NPC 用立绘图标；区域用多边形虚线 + 永久 tooltip 标签；缩放控件；加载中 spinner。
- 弹窗：标题 + 元信息（怪物：`Lv · 品阶 · 族群`；其它：`子类 · 区域`）+ 立绘 + 掉落列表（`drops[k]`）+ 截图（`p[]`，R2 远程）+「Mark complete」按钮（仅 `canComplete` 子类）。
- 路线规划（Farming route，左下）：筛选目标子类 + 区域 →「Plan route (N)」→ 点数 / 距离(k) / 预计时间(m) → 地图画折线；路线存 `localStorage`。
- 持久化：进度 `localStorage["aion2hub-progress-{map}"]`（marker id 数组）；路线 `localStorage["aion2hub-route-{map}"]`。
- 数据加载：每图一个动态 chunk（`JSON.parse` 大 JSON），切换地图时懒加载并缓存。

**资源清单**：

| 资源 | 数量 | 体积 | 说明 |
|---|---:|---:|---|
| 瓦片 `api/map-tile/{map}/{map}_{xx}_{yy}.webp` | 317 | ~15–20 MB（抽样 8–250 KB/张） | 1024×1024 WebP |
| 数据 JSON | 8（6 有内容） | 5.03 MB | 含 `markers` / `categories` / `regions` / `drops` |
| 子类图标 `/maps-assets/{icon}` | 29 个去重 | < 100 KB | WebP 小图标 |
| 怪物/NPC 立绘 `/maps-assets/mobs/*.webp` | 220 个去重 | ~1 MB（~4 KB/张） | `markers[].por` |
| 标记截图 `r2.aion2hub.com/...` | 1,043 张 | ~100 MB（~100 KB/张 1280×720） | `markers[].p[]`，仅弹窗内懒加载 |
| 掉落表 `drops` | 841 个 key | ~250 KB | `k` → 物品名数组 |

### 2.2 隐藏方块 `/maps/hidden-cubes`

- **标题区**：eyebrow「Collectibles」+ 标题「AION 2 Hidden Cube Locations」+ 说明「全地图 172 个隐藏方块，按区域…点开交互地图（已筛选为仅方块）查看精确位置并勾选已收集」。
- **区域卡（3 张）**：Verteron · Elyos · 102；Altgard · Asmodian · 69；Reshanta · Abyss · 1 → 链接 `/maps?map=<Key>&show=hiddenCube`（= 只开 collection/hiddenCube 过滤）。下方「Prefer to browse everything? → 世界地图」。
- **奖励图鉴**：「方块里能开出什么？」共 **40 种**物品；稀有度 chips：`2 Epic / 18 Unique / 1 Rare / 8 Common`；**32 个 notable 卡片**（图标 + 名称 + 稀有度 · 分类，链到 `/database/items/{id}`）；尾注「…plus 8 common consumables and materials」。
  - 32 个 notable 的稀有度分布：Epic 2、Unique 18、Rare 1、Special 11（图标 `/api/icon/items/{id}`，256px）。
- **FAQ（4 条）**：多少方块 / 在哪 / 能否追踪 / 开出什么。
- **注**：`World_L_B`（Eltnen）与 `World_D_B`（Morheim）数据里也各有 26 个 hiddenCube，但参考站专题页只列 Global 已上线的 3 个区域（172 个）——Eltnen/Morheim 为 KR/TW 数据、Global 尚未开放。移植时沿用同一口径（专题页 3 区域 / 172；地图内仍可看这两图的方块）。

---

## 三、移植方案

### 3.1 总体架构

```
src/app/maps/page.tsx                 # 世界地图（静态壳 + 客户端交互岛）
src/app/maps/hidden-cubes/page.tsx    # 隐藏方块专题页（服务端静态渲染）
src/components/maps/                  # MapExplorer（壳/状态）、MapCanvas（Leaflet）、
                                      # MapSidebar、MarkerPopup、MapLegend、CubeRewards、...
src/data/maps/                        # types.ts / meta.ts（中文标签 + 阵营/分类映射）/ cube-rewards.ts
public/maps/
  tiles/{map}/{map}_{xx}_{yy}.webp    # 317 张瓦片
  data/{map}.json                     # 精简后的每图数据（按需 fetch）
  icons/{iconPath}                    # 29 个子类图标
  portraits/mobs/*.webp               # 220 个立绘
  items/{itemId}.webp                 # 32 个隐藏方块奖励图标
scripts/maps/sync.mjs                 # 可重跑的数据/资源同步脚本（M0）
```

- **零后端**：不建表、不写 Server Action；页面无需登录；进度/偏好全在 `localStorage`。
- **服务端/客户端边界**：`/maps` 页面为静态壳（标题区 + 说明），交互全部在 `"use client"` 组件里；URL 参数用 `window.location.search` 初始化（避开 `useSearchParams` 在 Cache Components 下的 Suspense 约束），切换时 `history.replaceState` 回写。`/maps/hidden-cubes` 纯服务端静态渲染（数据来自 `src/data/maps/cube-rewards.ts`）。
- **依赖**：新增 `leaflet@1.9.4`（仅 `/maps` 客户端动态 `import("leaflet")`，`ssr: false`；不引 `react-leaflet`，避免版本兼容面）。Leaflet CSS 走组件内导入 + 令牌覆盖（不硬编码颜色）。
- **导航**：`Nav.tsx` 的 `links` 加 `{ label: "地图", href: "/maps" }`（桌面 + 移动共用同一数组）；隐藏方块页由 `/maps` 顶部链接进入，不单独占 Nav 位。

### 3.2 数据管道（`scripts/maps/sync.mjs`，可重跑）

流程：
1. 拉 `https://aion2hub.com/maps` HTML → 解析 8 个地图数据 chunk 的映射 → 下载并 `JSON.parse` 每图数据。
2. **精简**：丢弃 `markers[].p`（1,043 张 ~100 MB 远程截图，v1 弹窗不展示截图）；其余字段全保留（`id/n/c/s/x/y/r/p[去掉]/lv/rank/ct/por/k`）；`drops` 保留。
3. 写出 `public/maps/data/{map}.json`（按图拆包，单图最大 1.8 MB，gzip 后 ~250–350 KB；如需再瘦身可改数组编码，见风险 R3）。
4. 下载瓦片 317 张 → 用 `sharp`（已在 `node_modules`）重压 `webp q72`（可选，预计 ~15–20 MB → ~8–12 MB），写入 `public/maps/tiles/`。
5. 下载 29 个子类图标、220 个立绘、32 个奖励物品图标（`/api/icon/items/{id}` → `public/maps/items/{id}.webp`）。
6. 生成 `src/data/maps/manifest.json`（版本戳：参考站提取日期、地图列表、各图计数、KR/TW 标记、隐藏方块 3 区域汇总），供页面/校验脚本使用。

### 3.3 地图引擎（Leaflet）

- `L.map(el, { crs: L.CRS.Simple, minZoom: -5, maxZoom: 2, zoomSnap: 0.25, attributionControl: false, zoomControl: true, maxBoundsViscosity: 0.8 })`，`latLngBounds([0,0],[rows*tile, cols*tile])`。
- 瓦片：每格 `L.imageOverlay(url, [[H-(row+1)*tile, col*tile],[H-row*tile, (col+1)*tile]])`（与参考站一致，317 张全量可接受；只有 8×8 大图 64 张）。
- 标记：子类有图标 → `L.divIcon`（`iconSize = max(16, round(26*scale))`）；怪物/NPC 有 `por` → 立绘 `divIcon`；无立绘怪物/NPC → `circleMarker`（Canvas renderer，`preferCanvas: true`）；其余无图标子类 → 色点 `divIcon`。
- 区域：`L.polygon(borders.map(([x,y])=>[y,x]), { color: var(--c-map-region), weight: 1.5, dashArray: "5 6", fill: false })` + 中心永久 tooltip 区域名。
- 弹窗：用 React 渲染到 `popup.setContent(el)`（或模板字符串 + 事件委托）；「标记完成」按钮回写 `localStorage`。
- 主题：Leaflet 默认控件/弹窗样式用 CSS 变量覆盖（`--c-surface` / `--c-line` / `--c-ink` 等），深浅两主题一致；瓦片区底色 `--c-map-bg`（新增令牌）。

### 3.4 性能策略

- 默认只渲染 `defaultOn` 分类（合计 ~2,300 个标记，单图 ≤ 825）；怪物/NPC 默认关闭。
- 开启 monster/npc 时（单图最多 +7,057 个）：
  - 无立绘怪物/NPC 走 Canvas `circleMarker`（不产生 DOM 节点）；
  - 有立绘的（220 种，单图最多 654 个）用 `divIcon`，低缩放级别（zoom < 阈值）只显示 named/elite，放大后再显示全部；
  - 过滤/搜索变化时按集合 diff `addLayer/removeLayer`，不重建地图。
- 数据按图懒加载 + 内存缓存（切回不重复请求）；`public/maps/data/*.json` 由 nginx gzip 压缩。
- 搜索：输入防抖 150ms，只显示前 8 条建议。

### 3.5 进度追踪

- key：`aion2-maps-progress-v1`（对象 `{ [mapKey]: string[] }`），避免参考站按图多 key 的碎片化。
- 可勾选范围：数据中 `canComplete: true` 的子类（`monolithMaterial`、`namedBoss`）**+ `hiddenCube`**（参考站数据里 hiddenCube `canComplete=false`，与其专题页「逐个勾选、按区域显示完成度」的承诺不一致；我们统一设为可勾选，属于有意的改进）。
- UI：侧栏进度条（done/total，按当前地图可勾选子类）+「清除记录」；弹窗内「标记完成 / 已完成」；「显示已完成」关闭时已勾选标记降透明度或隐藏。

### 3.6 页面与交互设计（对齐 DESIGN.md）

**表面类型**：`/maps` = 工具页；`/maps/hidden-cubes` = 资料页。不做营销式大图/居中堆叠。

- `/maps`：
  - 顶部：面包屑（首页 / 地图）+ eyebrow「ATLAS · 地图」+ h1「亚特雷亚地图」+ 说明 + 右侧「隐藏方块位置 →」链接 + 数据来源/版本注（KR/TW 图与提取日期）。
  - 桌面（≥lg）：左侧 320px 侧栏（地图选择 / 搜索 / 开关 / 进度 / 分类树 / 重置）+ 右侧地图视口（`h-[72vh]` 圆角面板 + 细边）；移动端：地图在上、筛选收进可展开抽屉（底部按钮「筛选与图例」）。
  - 图例：左下角可折叠面板（沿用参考站信息，中文标签）。
  - 双主题：深色 = abyss 底 + gold 强调；浅色 = 羊皮纸底，地图面板加纸色描边/内阴影；控件/弹窗/标签全部走令牌。
- `/maps/hidden-cubes`：
  - 顶部：eyebrow「COLLECTIBLES · 收集物」+ h1「隐藏方块位置」+ 说明（172 个 / 3 区域）。
  - 区域卡 3 张（大数字 + 阵营色 + 「在地图中查看 →」）→ 深链 `?map=…&show=hiddenCube`。
  - 奖励区：标题「方块里能开出什么？」+ 总数 40 + 稀有度 chips + 32 卡片网格（图标 44px 圆角框 + 名称 + 稀有度 · 分类）；稀有度色沿用站点语义（Epic→violet、Unique→gold、Rare→azure、Common→ink-faint；Special→jade）；卡片数据驱动：`itemId` 命中站内词条才包 `<Link href="/db/item/{id}">`。
  - FAQ：4 条中文问答（`<details>` 或手风琴，延续站内 `rounded-lg border-line` 语言）。
- 令牌：新增 `--c-map-bg`、`--c-map-region`、`--c-map-pin-*`（分类色 5 个，取自参考站：location 金 / collection 紫 / gathering 绿 / creature 红 / npc 青，需压深以过浅色对比度），先写进 `DESIGN.md` → `globals.css` → `design.md lint` 0e0w。
- Slop Diagnostic 预判：地图页是工具表面（侧栏 + 画布，不触发 ③⑧⑩）；隐藏方块页注意 ③ Feature-tile grid（区域卡 3 张 + 奖励 32 格是内容必需，保持信息密度即可）。

### 3.7 中文本地化

- UI 文案 100% 中文（含分类/子类名、阵营、开关、空态、按钮、FAQ、来源注）。
- 固定标签映射（`src/data/maps/meta.ts`）：阵营 3、分类 5、子类 29、区域名 66（可按英文原名做中文对照；未翻译的回退英文）。
- **标记实体名**（地点 163 / 怪物 / NPC 等共 26,677 条）：v1 **保留英文原名**（与参考站一致；国服正式译名未定，人工翻译不现实）。类型预留 `nameZh?: string`；未来接国服客户端数据后由同步脚本回填。

---

## 四、决策表（推荐方案）

| # | 决策 | 推荐 | 理由 |
|---|---|---|---|
| D1 | 路由 | `/maps` + `/maps/hidden-cubes`；Nav 加「地图」 | 与参考站一致，语义清晰；专题页不占 Nav |
| D2 | 后端 | 零后端，纯静态 + localStorage | 与用户/微博系统解耦；可静态导出 |
| D3 | 地图引擎 | `leaflet@1.9.4`（动态 import，不引 react-leaflet） | 参考站同款；CRS.Simple + imageOverlay + divIcon 成熟；自研成本高、交互细节多 |
| D4 | 数据托管 | 本地镜像 `public/maps/*`；**不镜像** `p` 截图 | 不依赖外站运行时/防盗链；截图 100 MB 收益低 |
| D5 | 数据格式 | 按图拆包 + 精简（去 `p`）；保留 drops / regions | 单图最大 1.8 MB，按需加载；gzip 后 ~300 KB |
| D6 | 瓦片 | 317 张全量；sharp 重压 `webp q72`（可关） | 预估 15–20 MB → 8–12 MB；画质肉眼看不出差异 |
| D7 | 进度存储 | 单 key `aion2-maps-progress-v1`；可勾选 = `canComplete` + `hiddenCube` | 比参考站更一致（方块页承诺可勾选） |
| D8 | 性能 | 默认分类 + 怪物 Canvas/缩放分级 | 避免一次挂 7k DOM 节点 |
| D9 | 中文 | UI/分类/区域全中文；实体名 v1 英文 | 26k 实体名人工翻译不现实；预留 `nameZh` |
| D10 | 隐藏方块口径 | 3 区域 / 172（同参考站）；Eltnen/Morheim 26+26 仅在地图内可见 | 对齐 Global 已开放区域；数据里存在的方块不丢 |
| D11 | 物品链接 | 数据驱动（有词条才链 `/db/item/[id]`） | 沿用站点既定原则（第六轮） |

---

## 五、待拍板（Q1–Q5）

| # | 问题 | 选项 | 建议 |
|---|---|---|---|
| Q1 | 数据范围 | A. 全量 26,677 标记（含 7,057 怪物/NPC，默认关闭 + 性能策略）<br>B. 精简版：只收地点/收集物/采集/Boss，不含普通怪物与 NPC | **A**（全量入库，界面默认只开轻量分类） |
| Q2 | 实体名语言 | A. v1 全保留英文原名，后续接国服中文数据<br>B. v1 先人工翻译关键名（地点 163 + Boss/区域 ~100 条）<br>C. 有中文数据源可接（台服/国服客户端） | **A**（预留 `nameZh` 字段） |
| Q3 | 资源体积 | 本地镜像约 +20–25 MB（tiles ~15–20 + JSON 4.8 + 图标/立绘/物品 ~1.5）<br>是否接受？是否允许 sharp 重压瓦片（降到 ~8–12 MB）？ | 接受镜像；**允许重压** |
| Q4 | 路线规划（Farming route） | A. 进 v1（M3）<br>B. 后置，先做核心地图 + 隐藏方块 | **B**（M3 可选） |
| Q5 | 开工范围 | A. 立即做 M0–M2（同步脚本 + 两页 MVP）<br>B. 先看线框图/视觉稿再开工 | **A** |

**拍板结论（2026-12-25 用户确认）**：Q1 = **A 全量**（26,677 标记，怪物/NPC 默认关闭）；Q2 = **A 先保留英文原名**（暂不接台服中文数据，预留 `nameZh`）；Q3 = **接受本地镜像 + 允许重压瓦片，但必须保留原图**（`assets/maps/tiles-original/`，`--recompress` 可调参重压）；Q4 = **后置**（路线规划不进 v1）；Q5 = **A 立即开工 M0–M2**。

---

## 六、数据模型（TypeScript 草拟）

```ts
// src/data/maps/types.ts
export type MapKey = "World_L_A" | "World_L_B" | "World_L_Starter"
  | "World_D_A" | "World_D_B" | "World_D_Starter"
  | "Abyss_Reshanta_A" | "Abyss_Reshanta_B";
export type Faction = "light" | "dark" | "abyss";

export interface MapSubtype {
  key: string; label: string; icon?: string; scale?: number; canComplete?: boolean;
}
export interface MapCategory {
  name: string; label: string; defaultOn: boolean; subtypes: MapSubtype[];
}
export interface MapMarker {
  id: string; n: string; c: string; s: string; x: number; y: number;
  r?: string; lv?: number; rank?: "normal" | "named" | "elite";
  ct?: string; por?: string; k?: string;
  /** 预留：国服中文名 */
  nameZh?: string;
}
export interface MapRegion { name: string; borders: [number, number][][]; }
export interface MapData {
  map: MapKey; faction: Faction; cols: number; rows: number; tile: number;
  categories: MapCategory[];
  markers: MapMarker[];
  regions: MapRegion[];
  drops: Record<string, string[]>;
}
```

---

## 七、目录结构草拟

```
scripts/maps/sync.mjs                 # 同步脚本（tiles/data/icons/portraits/items + manifest）
public/maps/
  tiles/World_L_A/World_L_A_00_00.webp …
  data/{mapKey}.json
  icons/…  portraits/mobs/…  items/{id}.webp
src/data/maps/
  types.ts  meta.ts  manifest.json  cube-rewards.ts
src/components/maps/
  MapExplorer.tsx      # 客户端壳：状态（地图/筛选/搜索/进度）+ 侧栏 + 画布 + 图例
  MapCanvas.tsx        # Leaflet 封装（动态 import；瓦片/标记/区域/弹窗）
  MapSidebar.tsx       # 地图选择 / 搜索 / 开关 / 进度 / 分类树
  MapLegend.tsx
  CubeRewards.tsx      # 隐藏方块奖励网格（服务端组件）
src/app/maps/page.tsx
src/app/maps/hidden-cubes/page.tsx
```

---

## 八、分阶段（M0 → M4）

| 阶段 | 内容 | 验收门 |
|---|---|---|
| **M0 数据管道** ✅ | `scripts/maps/sync.mjs`：抓取/解析 6 图 JSON → 精简 → 下载瓦片（重压）+ 图标 + 立绘 + 32 物品图标 → manifest；`types.ts` / `meta.ts` 中文标签；校验脚本（数量、坐标边界、图标/立绘文件存在、hiddenCube=172） | 脚本可重跑；`public/maps` 体积 ≤ 25 MB；校验 0 错；`tsc` 绿 |
| **M1 世界地图 MVP** ✅ | `/maps` 页 + MapExplorer/MapCanvas/MapSidebar/MapLegend；Leaflet 瓦片/标记/区域/弹窗；分类过滤 + 搜索 + 完成度 + 图例 + 深链 `?map/?show/?marker`；双主题 + 响应式；Nav「地图」 | 8 图切换正常；Verteron 默认 825 标记渲染、弹窗/勾选/进度持久化；开启怪物不卡（首帧 < 1.5s）；390/360/1440 无横向溢出；双主题截图过；lint/tsc/build 绿 |
| **M2 隐藏方块页** ✅ | `/maps/hidden-cubes`：3 区域卡（深链过滤）+ 32 奖励卡 + 稀有度 chips + FAQ + 返回世界地图；方块可勾选进度 | 172 口径正确；深链进入只显示方块；物品卡图标 0 破图；双主题 + 三视口过 |
| **M3 打磨** | 完成度增强（monolith 进度条）、路线规划（可选）、怪物缩放分级/Canvas、SEO metadata、`docs/` 截图基线、Slop Diagnostic 打分 | 性能/视觉复核通过；`design.md lint` 0e0w |
| **M4 后续** | 首页「地图」入口卡；国服中文实体名回填；奖励物品词条联动 | 按需立项 |

---

## 九、质量闸门

```bash
npm run lint && npx tsc --noEmit && npm run build
npx @google/design.md lint DESIGN.md        # 新增令牌后须 0 error / 0 warning
```

- 视觉验证：390 / 360 / 1440 三视口 + 深/浅双主题截图 → vision 复核 → 存 `docs/`。
- 数据校验：`node scripts/maps/verify.mjs`（标记总数、坐标 ∈ [0, cols*tile]、图标/立绘/物品图标文件存在、hiddenCube 计数 172、KR/TW 标记）。
- 性能：首屏 JS（leaflet 动态 chunk）≤ ~60 KB gzip；单图默认标记 ≤ 825；开怪物后 DOM 节点数受控。

---

## 十、风险

| # | 风险 | 影响 | 对策 |
|---|---|---|---|
| R1 | 数据来源是参考站（第三方整理），非官方 | 数值/位置可能错；版权/署名 | 页面标注数据来源与提取日期；国服上线后换官方数据；仅资料站内部使用 |
| R2 | 资源体积（~20 MB）拖慢仓库/部署 | git 仓库膨胀 | 瓦片重压；`public/maps` 可后续改对象存储/独立静态目录 |
| R3 | 大数据 JSON（1.8 MB/图）解析卡顿 | 切图首帧慢 | 按图拆包 + 懒加载 + 缓存；必要时数组编码/分片 |
| R4 | 怪物/NPC 7k 标记渲染卡顿 | 移动端掉帧 | Canvas 渲染 + 缩放阈值 + 默认关闭 |
| R5 | Leaflet 在 React 19 / Next 16 下的 SSR 问题 | 构建/运行报错 | 仅客户端动态 import；容器 ref + useEffect 初始化/销毁 |
| R6 | 浅色主题下地图瓦片（暗色游戏图）与纸面冲突 | 视觉不协调 | 地图视口固定深色画布底（`--c-map-bg` 两主题都深）+ 纸色外框，像「嵌在纸面上的地图」 |
| R7 | 实体英文名与中文站气质不符 | 体验 | v1 明示「实体名暂用英文原名，待国服译名」；后续 `nameZh` 回填 |
| R8 | 参考站改版导致同步脚本失效 | 无法增量更新 | 已入库静态数据为主；脚本仅用于刷新，失败不阻塞站点 |

---

## 十一、与 plan.md 的关系

- 本文 = 地图系统 SSOT；`plan.md` §五待办、§六进度记录（第四十四轮）、§7.4 候选指向本文。
- 与 `user_system.md` / `vblog_system.md` 并列、互不依赖。

---

## 十二、进度记录

- **2026-12-25（第二轮 · M0–M2 落地：数据管道 + 世界地图 + 隐藏方块页）**
  - ✅ **M0 数据管道**：`scripts/maps/sync.mjs`（BFS 抓 `/maps` 动态 chunk → 解析 8 图 JSON → 去 `markers[].p` → `public/maps/data/*.json`；瓦片 317 张原图存 `assets/maps/tiles-original/`，sharp q72 重压到 `public/maps/tiles/`，18.8 MB → 13.3 MB，`--recompress` + `MAP_TILE_QUALITY` 可调；29 子类图标 / 220 立绘 / 32 物品图标；生成 `manifest.json` 与 `cube-rewards.json`）。`scripts/maps/verify.mjs` 校验 0 错。`public/maps` 合计 20.7 MB（≤ 25 MB 验收门）。`src/data/maps/{types,meta,cube-rewards}.ts` 中文标签/阵营/分类/族群/稀有度。
  - ✅ **令牌与样式**：`DESIGN.md` 增地图令牌（`map-bg` / `map-region*` / `map-pin-*` 7 色；浅色 `map-bg #141d33`），`design.md lint` 0e0w；`globals.css` 增 `--c-map-*`、Leaflet 覆盖样式（弹窗/控件/区域标签/图钉/立绘/色点）、图例与 `.map-spinner`。**踩坑**：Leaflet CSS 若在组件里 `import`，会被 Next 拆到 globals 之后的 chunk，把弹窗/控件压回默认白底 → 改为 `@import "leaflet/dist/leaflet.css"` 放在 globals 顶部；`.leaflet-touch` 下控件样式用 `.leaflet-container.leaflet-touch` 提高特异性压回。
  - ✅ **M1 世界地图 `/maps`**：`MapExplorer`（标题区 + 深链入口 + 信息条 + 桌面侧栏/移动端 `<details>` 抽屉 + 画布视口 + 加载/错误/空态）+ `MapSelector`（8 图按阵营分组）+ `MapSidebar`（搜索/建议、显示已完成、区域边界、进度条与清除、分类树与子类开关）+ `MapCanvas`（Leaflet CRS.Simple、`imageOverlay` 瓦片、区域多边形+标签、立绘 divIcon / 无立绘怪物 canvas circleMarker / 子类图标 divIcon / 色点、弹窗含掉落与「标记完成」）+ `MapLegend`（窄屏默认收起）+ 外部 store（`explorer-store` / `progress-store`，`useSyncExternalStore`，规避 `react-hooks/set-state-in-effect`；进度 `aion2-maps-progress-v1`）。深链 `?map/?show/?marker` + `replaceState` 回写。Nav 加「地图」（并把首页锚点改为 `/#...`，跨页可用）。
  - ✅ **M2 隐藏方块 `/maps/hidden-cubes`**：3 区域卡（Verteron 102 / Altgard 69 / Chaotic Middle Reshanta 1 → `/maps?map=<Key>&show=hiddenCube`）+ `CubeRewards`（稀有度 chips 2 史诗/18 传说/1 稀有/11 特殊/8 普通 + 32 奖励卡，图标 `/maps/items/{id}.webp`，数据驱动命中站内词条才链 `/db/item/[id]`）+ FAQ 4 条 + 返回世界地图。服务端静态渲染。
  - ✅ **验证**：`npm run lint`（0 error，仅 2 条既有 smoke.ts 警告）· `npx tsc --noEmit` 绿 · `npm run build` 绿（`/maps`、`/maps/hidden-cubes` 均已产出）· `verify.mjs` 绿 · `design.md lint` 0e0w。Chrome headless + CDP 实测（截图基线存 `docs/maps-baseline/`）：1440/390/360 × 双主题 **0 横向溢出**；Verteron 默认 825 标记（852 DOM 节点含 27 区域标签）、64/64 瓦片加载、0 console error；点标记弹窗 → 点「标记完成」→ localStorage 写入且按钮变「✓ 已完成」；开启怪物 7,292 可见（6,467 走 canvas，DOM 仅 +65 立绘）耗时 ~350 ms；深链 `?map=World_L_A&show=hiddenCube` 仅显示 102 方块、侧栏 `0 / 662`；隐藏方块页 32 图标 0 破图、chips 与 FAQ 正确。
  - ▶ 下一步（可选 M3/M4）：完成度增强、路线规划、首页入口卡、中文实体名回填、物品词条联动。

- **2026-12-25（第一轮 · 参考站拆解 + 移植规划）**
  - ✅ 拆解 aion2hub.com/maps：8 图 / 26,677 标记 / 317 瓦片 / 29 子类图标 / 220 立绘 / 1,043 截图；数据 JSON 5.03 MB；交互（筛选/搜索/进度/区域/图例/路线/深链）与 localStorage key 全部还原。
  - ✅ 拆解 /maps/hidden-cubes：3 区域 172 方块、40 物品（32 notable，2 Epic/18 Unique/1 Rare/11 Special）、FAQ；深链 `?show=hiddenCube`。
  - ✅ 移植方案成文：零后端静态模块 + Leaflet + 本地镜像 + 中文 UI/英文实体名（预留 nameZh）+ 双主题；M0–M4 分阶段；D1–D11 决策；Q1–Q5 待拍板。
  - ▶ 下一步：用户拍板 Q1–Q5 → M0 数据管道。
