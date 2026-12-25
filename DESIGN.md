---
version: alpha
name: AION 2 国服资料站
description: >
  深渊蓝黑底 + 金属金的游戏资料站。风格取自 AION 2 官方美术与 aion2hub：
  深蓝黑（非纯黑）底色、金属金作为唯一强调色、宽字距章节标题 + 金色菱形、
  大圆角细边卡片、金色胶囊徽章。信息密集优先，克制优先于炫技。
colors:
  primary: "#070b15"
  secondary: "#0d1424"
  tertiary: "#d9a93f"
  neutral: "#9aa4bd"
  surface: "#141d33"
  surface-deep: "#04070f"
  gold-soft: "#f0c75e"
  gold-deep: "#9a741f"
  ink: "#e8ecf6"
  ink-dim: "#9aa4bd"
  ink-faint: "#7d89a6"
  line: "rgba(148, 163, 199, 0.14)"
  azure: "#58a6e8"
  ember: "#e8703a"
  violet: "#b57be8"
  jade: "#4fc98a"
  # 全出血大图区（Hero / 呼吸区）· 第四十三轮
  # 文字色不随主题反转：Hero 底图是暗调巨龙，墨字压不住 → 两主题都是白字。
  hero-ink: "#ffffff"
  hero-ink-accent: "#f0c75e"
  band-accent: "#f0c75e"
  # ---- 地图模块（第四十四轮）----
  # 画布两主题都保持深色底（地图瓦片是暗调游戏图，浅色纸底上直接放会脏）；
  # 图钉/区域标签色固定在深色画布上，不随主题翻转。
  map-bg: "#070b15"
  map-region: "rgba(255, 255, 255, 0.4)"
  map-region-ink: "rgba(232, 236, 246, 0.82)"
  map-pin-location: "#e3bd6e"
  map-pin-collection: "#b6a0ff"
  map-pin-gathering: "#7bd88f"
  map-pin-creature: "#e06b5f"
  map-pin-monster: "#e0708a"
  map-pin-npc: "#6fc6e0"
  map-pin-quest: "#5fd8cb"
  # 浅色主题（data-theme="light"）—— 羊皮纸 + 墨蓝 + 古金
  light:
    primary: "#f5f1e6"
    secondary: "#fffdf8"
    tertiary: "#8f6a14"
    neutral: "#4a5670"
    surface: "#ece5d3"
    surface-deep: "#e8e1cd"
    gold-soft: "#7c590e"
    gold-deep: "#6f5110"
    ink: "#1b2436"
    ink-dim: "#4a5670"
    ink-faint: "#566179"
    line: "rgba(74, 86, 112, 0.16)"
    azure: "#1d5fa8"
    ember: "#9c3f17"
    violet: "#6d3fb5"
    jade: "#17673f"
    hero-ink: "#ffffff"
    hero-ink-accent: "#ffe9a8"
    band-accent: "#36425a"
    # 地图画布浅色下仍是深底（比深色主题略浅一档，与纸面形成「嵌在纸上的地图」）
    map-bg: "#141d33"
    # Hero / 呼吸区的**等效底色**（= 底图被遮罩压暗后的合成色，用于对比度计算）
    hero-bg: "#1b2436"
    band-bg: "#eae4d4"
typography:
  hero:
    fontFamily: Cinzel
    fontSize: 4.75rem
    fontWeight: 900
    lineHeight: 1.08
    letterSpacing: "0.03em"
  band:
    fontFamily: Cinzel
    fontSize: 3rem
    fontWeight: 700
    lineHeight: 1.22
  h2:
    fontFamily: Cinzel
    fontSize: 2.25rem
    fontWeight: 700
    lineHeight: 1.18
  h3:
    fontFamily: Geist
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
  body-md:
    fontFamily: Geist
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: Geist Mono
    fontSize: "0.75rem"
    fontWeight: 500
    letterSpacing: "0.08em"
  stat-mono:
    fontFamily: Geist Mono
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.1
rounded:
  sm: 4px
  md: 8px
  lg: 12px
  xl: 16px
  pill: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
  section: "64px"
  section-lg: "80px"
components:
  button-primary:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.primary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 12px
  button-primary-hover:
    backgroundColor: "{colors.gold-soft}"
    textColor: "{colors.primary}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.tertiary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 12px
  button-secondary-hover:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.gold-soft}"
  badge-gold:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.primary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
  card-surface:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: 20px
  card-surface-hover:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
  stat-row:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.ink}"
    typography: "{typography.stat-mono}"
  section-heading:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.ink}"
    typography: "{typography.h2}"
  link-body:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.azure}"
    typography: "{typography.body-md}"
  meta-faint:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.ink-faint}"
    typography: "{typography.label}"
  card-deep:
    backgroundColor: "{colors.surface-deep}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
  badge-danger:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.ember}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
  badge-epic:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.violet}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
  badge-success:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.jade}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
  hairline-divider:
    backgroundColor: "{colors.line}"
    height: 1px
  gilt-shadow-accent:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.gold-deep}"
    typography: "{typography.label}"
  meta-dim:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.neutral}"
    typography: "{typography.body-md}"
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 12px
  # ---- 浅色主题（data-theme="light"）专用表面 ----
  # 语义与深色主题一一对应，只是取值来自 light 色板。
  # 组件里通过 CSS 变量间接消费（--c-*），因此这些 token 在实现层是活的。
  light-page:
    backgroundColor: "{colors.light.primary}"
    textColor: "{colors.light.ink}"
  light-section:
    backgroundColor: "{colors.light.surface-deep}"
    textColor: "{colors.light.ink}"
  light-card:
    backgroundColor: "{colors.light.secondary}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.lg}"
    padding: 20px
  light-inset:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink-dim}"
    rounded: "{rounded.md}"
    padding: 12px
  light-hairline:
    backgroundColor: "{colors.light.line}"
    height: 1px
  light-button-primary:
    backgroundColor: "{colors.light.tertiary}"
    textColor: "{colors.light.secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 12px
  light-button-primary-hover:
    backgroundColor: "{colors.light.gold-soft}"
    textColor: "{colors.light.secondary}"
  light-button-secondary:
    # 实现 = 透明底 + gold/40 描边，hover 时 bg-gold/10 落在纸色上 ≈ #ebe4d1；
    # gold-soft 文字在 #ebe4d1 上为 5.03:1（AA 达标）。
    backgroundColor: "color-mix(in srgb, #8f6a14 10%, #f5f1e6)"
    textColor: "{colors.light.gold-soft}"
    rounded: "{rounded.pill}"
    padding: 12px
  light-badge-gold:
    backgroundColor: "{colors.light.tertiary}"
    textColor: "{colors.light.secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
  light-badge-epic:
    backgroundColor: "{colors.light.primary}"
    textColor: "{colors.light.violet}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
  light-badge-danger:
    backgroundColor: "{colors.light.primary}"
    textColor: "{colors.light.ember}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
  light-badge-success:
    backgroundColor: "{colors.light.primary}"
    textColor: "{colors.light.jade}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
  light-link-body:
    backgroundColor: "{colors.light.primary}"
    textColor: "{colors.light.azure}"
    typography: "{typography.body-md}"
  light-meta-dim:
    backgroundColor: "{colors.light.primary}"
    textColor: "{colors.light.neutral}"
    typography: "{typography.body-md}"
  light-meta-faint:
    backgroundColor: "{colors.light.primary}"
    textColor: "{colors.light.ink-faint}"
    typography: "{typography.label}"
  light-gilt-shadow-accent:
    backgroundColor: "{colors.light.primary}"
    textColor: "{colors.light.gold-deep}"
    typography: "{typography.label}"
  light-input-field:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 12px
  light-stat-row:
    backgroundColor: "{colors.light.secondary}"
    textColor: "{colors.light.ink}"
    typography: "{typography.stat-mono}"
  light-section-heading:
    backgroundColor: "{colors.light.primary}"
    textColor: "{colors.light.ink}"
    typography: "{typography.h2}"
  light-card-surface-hover:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
  # ---- 全出血大图区（Hero / 呼吸区）· 第四十三轮 ----
  # 文字色不随主题反转：两主题 Hero 都是白字（底图是暗调巨龙，墨字压不住）。
  light-hero-title:
    backgroundColor: "{colors.light.hero-bg}"
    textColor: "{colors.light.hero-ink}"
    typography: "{typography.hero}"
  light-hero-body:
    backgroundColor: "{colors.light.hero-bg}"
    textColor: "{colors.light.hero-ink}"
    typography: "{typography.body-md}"
  light-hero-eyebrow:
    backgroundColor: "{colors.light.hero-bg}"
    textColor: "{colors.light.hero-ink-accent}"
    typography: "{typography.label}"
  light-hero-ghost-button:
    backgroundColor: "{colors.light.hero-bg}"
    textColor: "{colors.light.hero-ink-accent}"
    rounded: "{rounded.pill}"
    padding: 12px
  light-band-eyebrow:
    backgroundColor: "{colors.light.band-bg}"
    textColor: "{colors.light.band-accent}"
    typography: "{typography.label}"
  light-band-title:
    backgroundColor: "{colors.light.band-bg}"
    textColor: "{colors.light.ink}"
    typography: "{typography.h2}"
  # ---- 深色主题的全出血大图区（Hero / 呼吸区）----
  hero-title:
    backgroundColor: "{colors.surface-deep}"
    textColor: "{colors.hero-ink}"
    typography: "{typography.hero}"
  hero-body:
    backgroundColor: "{colors.surface-deep}"
    textColor: "{colors.hero-ink}"
    typography: "{typography.body-md}"
  hero-eyebrow:
    backgroundColor: "{colors.surface-deep}"
    textColor: "{colors.hero-ink-accent}"
    typography: "{typography.label}"
  band-eyebrow:
    backgroundColor: "{colors.surface-deep}"
    textColor: "{colors.band-accent}"
    typography: "{typography.label}"
  # ---- 地图模块（第四十四轮）----
  map-canvas:
    backgroundColor: "{colors.map-bg}"
    textColor: "{colors.ink}"
  light-map-canvas:
    backgroundColor: "{colors.light.map-bg}"
    textColor: "{colors.hero-ink}"
  map-region-line:
    backgroundColor: "{colors.map-region}"
    textColor: "{colors.primary}"
  map-region-label:
    backgroundColor: "{colors.map-bg}"
    textColor: "{colors.map-region-ink}"
  map-pin-location:
    backgroundColor: "{colors.map-pin-location}"
    textColor: "{colors.primary}"
  map-pin-collection:
    backgroundColor: "{colors.map-pin-collection}"
    textColor: "{colors.primary}"
  map-pin-gathering:
    backgroundColor: "{colors.map-pin-gathering}"
    textColor: "{colors.primary}"
  map-pin-creature:
    backgroundColor: "{colors.map-pin-creature}"
    textColor: "{colors.primary}"
  map-pin-monster:
    backgroundColor: "{colors.map-pin-monster}"
    textColor: "{colors.primary}"
  map-pin-npc:
    backgroundColor: "{colors.map-pin-npc}"
    textColor: "{colors.primary}"
  map-pin-quest:
    backgroundColor: "{colors.map-pin-quest}"
    textColor: "{colors.primary}"
---

## Overview

AION 2（永恒之塔 2）国服玩家资料站。视觉主张是**深渊里的金属**：
底色是带蓝调的深黑（不是纯黑，避免廉价感），唯一的强调色是金属金，
一切亮色都要有理由——数据稀有度、功能状态、分类徽章才允许出现第二种彩色。

站点是**资料工具**，不是营销页。用户来这里是为了查装备数值、刷副本、找攻略。
因此视觉的第一职责是**可读与可扫读**，第二职责才是氛围。
氛围必须让位：任何装饰如果增加了阅读成本，就是负债。

设计基调取自三处来源，融合而非拼贴：
- **骨架**取自台服官网（倒计时条 → Hero + 大搜索 → 资料库分类 → 职业 → 装备）
- **美术**取自 aion2hub（深蓝黑底 + 金属金、宽字距章节标题 + 金色菱形、大圆角细边卡片、金色胶囊徽章）
- **数据呈现**取自韩服官网（图标 + 数字统计行、数据版本戳、清爽分类）

## Colors

- **primary `#070b15`（abyss）**：主底色。刻意带蓝调，纯黑 `#000` 会让大面积深色显得廉价。
- **surface-deep `#04070f`**：更深的分区底，用于明暗交替带（如「国服情报」新闻段）。
- **secondary `#0d1424`（surface）**：卡片底。
- **surface `#141d33`（surface-2）**：卡片内嵌块、输入框、悬浮态。
- **tertiary `#d9a93f`（gold）**：品牌金。**唯一的高强调色**，用于主按钮、章节菱形、徽章、聚焦环、hover 高亮。
  金色永远是「引导视线」的工具，不是铺底色。
- **gold-soft `#f0c75e`**：金色高亮态（hover / 渐变文字亮部）。
- **gold-deep `#9a741f`**：金色阴影端与描边态，用于金属渐变文字的第三段。
- **ink `#e8ecf6` / ink-dim `#9aa4bd` / ink-faint `#7d89a6`**：三级文字层次。
  正文用 ink，次要说明用 ink-dim，时间戳/标签用 ink-faint。
  ink-faint 由原 `#5f6a85` 上调（该值在 abyss 底仅 3.64:1，未达 WCAG AA）。
  现值在 abyss / surface / surface-2 / abyss-deep 上的对比度为 5.62 / 5.25 / 4.79 / 5.76，**全部达标**，
  且仍保留 ink (16.6) → ink-dim (7.9) → ink-faint (5.6) 的层级落差。
- **line `rgba(148,163,199,0.14)`**：所有描边。低透明度是本站「细边」质感的来源，禁止改成实色。
- **azure / ember / violet / jade**：四个功能色，**只在语义位出现**——
  azure = 链接/信息，ember = 危险/删除/未上线，violet = 史诗/辅助，jade = 完成/成功。
  它们不是装饰色：任何时候同一屏内出现的彩色数量应控制在 2 种以内。

### 色彩配对纪律

- 金色文字（gold-soft）**只放在 abyss / surface 上**，不要放在 gold 底上（同色系相撞，失去金属感）。
- 金属渐变文字（`.text-gilt`）是**标题专用**：`#fdf3d7 → #f0c75e → #b98a24`。
  它是本站唯一允许的「装饰性渐变」，用于 AION 2 主标与词条名，不要扩展到普通正文。
- 紫蓝渐变背景禁止。现有渐变只有两处：`.hero-glow`（金 + 蓝的径向光晕，透明度 ≤ 0.16）与 `.text-gilt`。

### 浅色主题（Light Theme · 第四十二轮）

站点提供**深色（默认）/ 浅色**两套视觉，通过 Nav 右侧的主题按钮切换，用户选择持久化在
`localStorage["aion2-theme"]`。两套主题**共用同一套语义令牌名**，组件类名零改动——
换肤只发生在 `globals.css` 的 `:root` / `[data-theme="light"]` 两层。

**机制约束（改动时必须遵守）**

| 约束 | 原因 |
|---|---|
| `@theme` 必须写成 `@theme inline` | 非 inline 会在构建期把 `var(--c-ink)` 展开成字面量，浅色覆盖彻底失效 |
| 主题预设脚本必须放在 `<head>` 内联且阻塞 | `data-theme` 决定**首帧颜色**；hydration 后再设 = 一次深色闪回 |
| 主题态读 `document.documentElement` 的属性 | 服务端恒为 `dark`，客户端快照读真实值 → 天然无 hydration mismatch |
| 禁止在组件里写 `dark:` 变体 | 主题切换靠 CSS 变量，不是 Tailwind 变体；写死变体会与令牌层打架 |
| 组件内禁止硬编码 `rgba()` / `hex` | 硬编码 = 浅色下必然错色；一律走 `var(--c-*)` |

**浅色美学定位：羊皮纸 + 墨蓝 + 古金**（不是纯白）

| 语义 | 深色 | 浅色 | 说明 |
|---|---|---|---|
| abyss（页面底） | `#070b15` | `#f5f1e6` | 羊皮纸底，**不用纯白**（纯白廉价且刺眼） |
| abyss-deep（更深分区） | `#04070f` | `#e8e1cd` | 呼吸区 / footer 的次级底 |
| surface（卡片） | `#0d1424` | `#fffdf8` | 近白纸面，与 abyss 拉开极小亮度差 |
| surface-2（内嵌块） | `#141d33` | `#ece5d3` | 输入框、悬浮态 |
| line（描边） | `rgba(148,163,199,.14)` | `rgba(74,86,112,.16)` | 浅色下需**更实**才看得见 |
| ink（正文） | `#e8ecf6` | `#1b2436` | 墨蓝 |
| ink-dim | `#9aa4bd` | `#4a5670` | |
| ink-faint | `#7d89a6` | `#566179` | |
| gold | `#d9a93f` | `#8f6a14` | 浅色下必须**大幅压深**，否则金底白字不达标 |
| gold-soft | `#f0c75e` | `#7c590e` | 金色文字一律用 soft；浅色下 soft 才是可读的深金 |
| gold-deep | `#9a741f` | `#6f5110` | |
| on-gold（金底上的字） | `#070b15` | `#fffdf8` | 深字 / 纸白，随主题翻转 |
| bar-ink（彩色条上的字） | `#fffdf8` | `#0b1120` | 赛季条等彩色块上的文字 |
| azure | `#58a6e8` | `#1d5fa8` | |
| ember | `#e8703a` | `#9c3f17` | |
| violet | `#b57be8` | `#6d3fb5` | |
| jade | `#4fc98a` | `#17673f` | |

**浅色对比度实测**（ink / ink-dim / ink-faint 在 paper / surface / surface-2 / abyss-deep 上）

- ink：13.76 / 15.28 / 12.36 / 11.89
- ink-dim：6.51 / 7.23 / 5.85 / 5.63
- ink-faint：5.50 / 6.11 / 4.94 / 4.76
- gold-soft（浅色主题的**金色文字**）：5.65 / 6.27 / 5.08 / 4.88 — 全部 ≥ AA(4.5)
- azure 5.72 / ember 5.93 / violet 6.14 / jade 6.10 — 全部达标
- **gold 在 surface-2 / abyss-deep 上仅 3.94 / 3.79，不达标** → 因此
  gold **只作底色、边框、装饰**，作文字时必须用 gold-soft。这是浅色主题最关键的一条纪律。

**浅色主题专属陷阱**

1. **金色底按钮**：底色 gold 压深成 `#8f6a14`，文字用 `text-on-gold`（纸白）而非 `text-abyss`
   （浅色下 abyss 是纸色 → 纸底纸字，完全不可读）。
2. **彩色进度条上的字**：赛季条底色是 gold/azure/ember 半透明，字必须用 `text-bar-ink`，
   浅色下是墨色；用 `text-on-gold` 或 `text-ink` 都会撞色。
3. **立绘下缘渐隐**：职业卡底部渐变用 `var(--c-portrait-fade)`，
   浅色下必须是**纸色**（`#ece5d3`）而非深色，否则人物会被洗白 / 被压黑。
4. **遮罩层**：Nav 毛玻璃、弹窗遮罩、卡片叠加层统一用 `var(--c-overlay)`，
   不要用 `bg-abyss/85` 这类「按深底色算透明度」的写法——浅色下 abyss 是浅色，遮罩会失效。
5. **发光/阴影**：全部走 `var(--c-gold-glow*)` / `var(--c-violet-glow*)` / `var(--c-azure-glow)` /
   `var(--c-shadow)`，浅色下这些值已调暗调透，避免发光过曝。

### 地图模块令牌（第四十四轮）

地图画布（Leaflet 视口）在**深浅两主题下都是深底**：瓦片本身是暗调游戏图，浅色纸底直接承托会显脏。
做法是把地图当成「嵌在纸面上的地图」——外框用 `surface` + `line`，画布内部用固定的深色令牌。

| 令牌 | 深色 | 浅色 | 用途 |
|---|---|---|---|
| `--c-map-bg` | `#070b15` | `#141d33` | 地图画布底 / Leaflet 容器底 |
| `--c-map-region` | `rgba(255,255,255,.4)` | 同左 | 区域边界虚线 |
| `--c-map-region-ink` | `rgba(232,236,246,.82)` | 同左 | 区域名标签（画布内） |
| `--c-map-pin-location` | `#e3bd6e` | 同左 | 地点图钉（金） |
| `--c-map-pin-collection` | `#b6a0ff` | 同左 | 收集物图钉（紫） |
| `--c-map-pin-gathering` | `#7bd88f` | 同左 | 采集图钉（绿） |
| `--c-map-pin-creature` | `#e06b5f` | 同左 | 生物 / 首领图钉（红） |
| `--c-map-pin-monster` | `#e0708a` | 同左 | 怪物图钉（玫红） |
| `--c-map-pin-npc` | `#6fc6e0` | 同左 | NPC 图钉（青） |
| `--c-map-pin-quest` | `#5fd8cb` | 同左 | 任务图钉（青绿，预留） |

- 图钉 / 区域标签只在**深色画布**上出现，所以这些令牌只定义在 `:root`，浅色主题不覆盖（`--c-map-bg` 除外）。
- **画布外的地图 UI**（侧栏分类圆点、图例、地图选择器、弹窗）一律走语义令牌：
  地点 = gold、收集物 = violet、采集 = jade、怪物/生物 = ember、NPC = azure；
  阵营 = 天族 gold / 魔族 ember / 深渊 violet。不要在图钉以外的 UI 上使用 `--c-map-pin-*`。
- 地图视口的边框、弹窗、缩放控件、开关全部走 `surface / surface-2 / line / ink / gold` 语义令牌，双主题自动适配。

## Typography

- **展示字体 Cinzel**（衬线，全大写拉丁，气质古典厚重）+ 中文回退宋体（Songti SC / STSong / SimSun）。
  用于 hero 标题、章节标题（h2 / band）、词条名。
  这是本站「古典奇幻」的辨识度来源，**不可替换为无衬线**。
- **正文字体 Geist** + 中文 PingFang SC / Hiragino Sans GB / Microsoft YaHei / Noto Sans SC。
  覆盖所有正文、按钮、导航、表单。
- **等宽 Geist Mono**：数字统计、时间戳、版本号、ID、参数键值。
  凡是「成组的数字」都用等宽，保证纵向对齐可扫读。

### 字阶

| 角色 | 尺寸 | 字重 | 字距 | 用途 |
|---|---|---|---|---|
| hero | clamp(3.25rem, 2.4rem + 3.4vw, 4.75rem) | 900 | 0.03em | 首屏主标题 —— **仅 Hero.tsx** |
| band | clamp(1.875rem, 1.3rem + 2vw, 3rem) | 700 | — | 呼吸区大字报 —— **仅 BreathBand.tsx** |
| h2 | clamp(1.75rem, 1.3rem + 1.4vw, 2.25rem) | 700 | — | 章节标题 |
| h3 | 1.25rem | 600 | — | 卡片标题 |
| body-md | 1rem | 400 | — | 正文 |
| label | 0.75rem | 500 | 0.08em | 徽章/胶囊标签 |

- 字重对比要**戏剧化**：标题 700–900 与正文 400 之间拉开，不要出现 400 vs 600 这种 timid 对比。
- 章节标题用 `letter-spacing: 0.18em` 以上的宽字距 + 金色菱形装饰。
- 等宽标签（label）一律 **uppercase + 字距 0.08em**，但**不要**加中点分隔符（`·`）——
  中点分隔的 meta 行是 AI 模板的典型标志。
- **hero 与 band 是专用字阶**，各自只有一个使用点，不得挪用或复制。
  band 是全站唯一的「居中大字报」表面（见 Layout 节的呼吸区约束）。

## Layout

- 内容最大宽度 `max-w-7xl`（1280px），居中，左右 padding 移动端 16px / 桌面 24px。
- **区块纵向节奏**：`py-16 md:py-20`（64px / 80px）。这是默认节拍。
- **禁止所有区块使用完全相同的 padding + 相同结构**。
  每个区块至少在以下一项上与其他区块不同：底色明暗、区块高度、标题对齐、卡片形态（网格 / 横向滚动 / 列表 / 图表）、有无全出血元素。
- 首页固定节奏（当前实现，勿轻易改动）：
  `CountdownStrip → Hero → NewsTicker → DatabaseSection → ClassesSection → BreathBand → GearShowcase → ToolsSection → SeasonSection → Footer`
- 信息密集区块（数据库、职业、装备）用**网格**；资讯类（新闻、赛季）用**列表行**；
  工具类用**卡片墙**；不要三处都用同一种卡片网格。

### 呼吸区（BreathBand）约束

「呼吸区」= 全出血大图 + 居中大字报（`BreathBand` 组件，`py-24 md:py-32`）。
它是**全站唯一的居中大字报表面**，规则如下：

1. **全站 ≤ 1–2 处**，当前仅首页 1 处。新页面需要节奏变化时，
   **优先**用明暗分区带（`bg-abyss-deep` / `bg-surface/60` + `border-y`）或区块形态切换。
2. **首页专属**。首页是「品牌 + 资料入口」的门面，需要一处呼吸；
   微博 / 个人页 / 话题页 / 详情页等社交流与工具流**不要使用**——那里需要信息密度，不是标语。
3. `text-band` 字阶仅供本组件，不得挪用。
4. 确实需要第二处时，**换一种表面**（横向引言条、左对齐引文），不要复制居中大字报。

理由：Slop Diagnostic tell ⑧ Center stack。单处居中大字报是刻意的构图选择；
每页都插一条就会变成「每页中间插一条居中标语」的模板套路。

### 全出血大图区（Hero / 呼吸区）· 第四十三轮

Hero 与呼吸区是全站仅有的两处**全出血大图**。它们的底图与遮罩规则由本节约束，
改动前必须先读这一节。

**当前底图**（统一归入 `public/images/keyart/`，`home-*` 前缀 = 首页专属主视觉）

| 位置 | 文件 | 原始来源 | 尺寸 / 体积 |
|---|---|---|---|
| Hero | `public/images/keyart/home-hero.webp` | 巨龙 draupnir（`1772659046074-draupnir.jpg`，选型后原图已删） | 1920×1080 · 107 KB |
| 呼吸区 | `public/images/keyart/home-breath.webp` | 天空之城 zaser（`…Zaser_Image.jpg`，选型后原图已删） | 1920×1080 · 115 KB |

**选型判据**（逐张做像素统计 + 实拍对比，不是"看着顺眼"）

| 候选 | 均亮 | 中央亮 | 冷暖 | 判定 |
|---|---|---|---|---|
| 旧 `cover.jpg` | 83 | 66 | 暖 +49 | ✗ 浅色主题下暖橙城堡叠米色纸面 = 脏橙褐 |
| 旧 `hero.avif` | 110 | 101 | 暖 +45 | ✗ 过亮且暖黄 |
| 天空之城 zaser | 111 | 115 | 冷 −59 | △ **只适合深色主题**（浅色下白字压在亮云上仅 1.3:1）→ 改作呼吸区 |
| 巨龙 draupnir | 72 | 55 | 冷 −21 | ✓ 冷调暗底，暗部够承载文字 → **深浅两主题同一张图都成立** → Hero |
| 粉发少女 mirror-guide | 112 | 110 | 暖 +62 | ✗ 图内嵌有文字 |
| 绿谷 vakron | 60 | 50 | 暖 +29 | ✗ 暖绿与「深渊蓝黑 + 金属金」冷调基底不搭 |

**核心纪律**

1. **Hero 与呼吸区不得用同一张图**。当前是「暗调巨龙（Hero）+ 明亮天空之城（呼吸区）」，
   形成明暗 + 题材双重对比；同图会让「换气」变成「重复」。
2. **Hero 底图必须够暗（中央最亮处 ≤ 165）**，否则浅色主题下白字压不住。
   实测巨龙中央 155 → 靠 `--c-hero-vignette-a`（浅色 0.62 墨蓝）压到 93 → 白字 5.78:1。
3. **遮罩必须走专用令牌，禁止用 `bg-abyss` 做渐隐**。
   浅色主题的 `abyss` 是米白，用 `from-abyss … to-abyss` 会在暗图与页面底之间切出一条
   水平硬边（实测：底部 1/5 突然变奶白）。正确做法是 `--c-hero-veil-*` / `--c-band-fade-*`
   这类**主题语义各自独立**的令牌。
4. **遮罩强度随底图明暗反向调整**：暗底图（Hero 巨龙）用重遮罩 0.58–0.62；
   亮底图（呼吸区天空之城）浅色侧需 **0.86** 才能把中央提到 175+ 让深墨字达标。
5. **浅色主题的 Hero 是"浅色页面里的深色区块"**——这不是 bug，是刻意对比。
   巨龙退为剪影，白字 + 墨色柔光阴影立住。深色主题下同一张图保持全貌。
6. **文字色不随主题反转**：`--c-hero-ink` 两主题都是白（墨字压在暗底上不可读）。
   仅 eyebrow / 幽灵按钮 / ⌘K 等小元素按底色分别调整（见下表）。

**Hero / 呼吸区文字令牌**

| 令牌 | 深色 | 浅色 | 用途 |
|---|---|---|---|
| `--c-hero-ink` | `#ffffff` | `#ffffff` | 主标题 / 副标题 |
| `--c-hero-ink-dim` | `rgba(255,255,255,.86)` | `rgba(255,255,255,.9)` | 正文 / 数字行 |
| `--c-hero-ink-accent` | `#f0c75e` | `#ffe9a8` | eyebrow 小标语（亮天空上要更亮） |
| `--c-hero-text-shadow` | 金辉光 + 黑影 | 墨色柔光 | 浅色下**不能**用白晕（压在暗图上无效） |
| `--c-hero-ghost-ink` | `#f0c75e` | `#ffe9a8` | 幽灵按钮文字 |
| `--c-hero-kbd-ink` | `#7d89a6` | `#4a5670` | ⌘K（在**纸白搜索框内**，浅色必须是墨色） |
| `--c-band-accent` | `#f0c75e` | `#36425a` | 呼吸区 eyebrow（浅色下亮金只有 3.17:1） |

**对比度实测**（纯背景法：隐藏文字后对同一 bbox 采样，避开抗锯齿边缘）

- Hero / 深色：6.22 / 7.42 / 11.13 / 8.09 / 16.22 / 10.44–16.34 — 全部 ≥ AA
- Hero / 浅色：4.69 / 5.78 / 6.83 / 5.40 / 10.69 / 5.06 / 6.11–10.45 — 全部 ≥ AA
- 呼吸区 / 深色：11.16 / 6.65 / 7.48 — 全部 ≥ AA
- 呼吸区 / 浅色：4.66 / 7.12 / 5.57 — 全部 ≥ AA

## Elevation & Depth

- 深色界面不用阴影堆叠，用**描边 + 表面亮度差**表达层次：
  `abyss(#070b15) → surface(#0d1424) → surface-2(#141d33)`，每层靠 `border-line` 收边。
- hover 表现：卡片整体上浮 `-translate-y-0.5` + 边框转金 `border-gold/50`，
  时长 500ms，缓动 `ease-out-expo`。**不要**用缩放或阴影放大。
- 装饰性光斑（`.hero-glow`、区块内的 `blur-3xl` 金色光晕）透明度必须 ≤ 0.16，
  且只在首屏 Hero 与一个重点区块出现。装饰性光斑不是分区层级的替代品。

## Shapes

- 圆角是本站「金属 + 柔边」气质的一部分，但**必须有层级**，不能全站一个值：
  - `rounded-sm` 4px：小徽章、参数标签、色块
  - `rounded-md` 8px：输入框、内嵌块、小按钮
  - `rounded-lg` 12px：常规卡片
  - `rounded-xl` 16px：大卡片容器、横向滚动卡、组合卡
  - `rounded-2xl` 24px：Composer 等大输入容器
  - `rounded-full`：胶囊徽章、头像、图标按钮
- **同一层级内统一，跨层级必须不同**。禁止全站 12–16px 一刀切。
- 尖锐元素（章节分隔线、表格行线、参数键值行）保持 0 圆角，
  与柔边卡片形成对比——全圆角会让页面显得软塌。

## Components

- **主按钮**：金色胶囊底 + `text-on-gold` 文字（深色=深字 / 浅色=纸白）。
  页面上**只有一个**高强调主按钮。
- **次按钮**：透明底 + 金色描边 + 金色文字。
- **主题切换按钮**：`ThemeToggle` 组件，Nav 内（桌面 + 移动各一个），
  圆形 32px、描边 `border-line`，图标随当前主题翻转（深色显太阳 / 浅色显月亮），
  `aria-label` 与 `title` 同步描述「将切换到哪个主题」。图标由 `useSyncExternalStore`
  订阅 `<html data-theme>` 得出，**不要**改成 useState + useEffect（会触发级联渲染 lint 错误）。
- **章节标题**：`SectionTitle` 统一负责——金色菱形/短线 + 宽字距标题 + 可选副标 + 右侧「查看全部 →」。
  所有区块的章节标题走同一组件，不要各写各的。
- **卡片**：`bg-surface` + `border-line` + `rounded-lg`；hover 上浮 + 金边。
  同一区块内卡片尺寸/形态要有变化（bento 式混排），不要清一色等大等高。
- **统计数字**：`Geist Mono`，无图标框、发丝分隔线、hover 转金。
  数字是主角，图标只是辅助。
- **徽章 / 胶囊标签**：`rounded-full` + 品质色描边 + 低透明度底 + 同色文字。
- **表单**：`bg-surface-2` 输入框 + `focus:border-gold/60` + `focus:ring-1 focus:ring-gold/40`。
  聚焦环必须是金色，不得换成浏览器默认蓝。**不要写 `[color-scheme:dark]`**——
  它会把原生控件（日期选择、滚动条）锁死成深色，浅色主题下与纸面冲突。
- **徽章稀有度色阶**（词条页已实现，不得随意改动）：
  传说 = 金，史诗 = 紫，稀有 = 蓝，其余 = ink-faint。

## Do's and Don'ts

**Do**
- 新区块先问「这是哪一种表面」：工具页 / 资料页 / 社交流 / 营销页，选对应的结构范式，不要混用。
- 用金色引导视线：一个视口内的高强调元素不超过 2 个。
- 数字、ID、版本号、参数值一律等宽。
- 需要节奏变化时，换区块类型或换底色明暗，而不是只调 padding。
- 新增颜色一律先加到 `globals.css` 的令牌层（`:root` + `[data-theme="light"]`），
  再在组件里用语义类名（`bg-surface` / `text-ink-dim` / `text-bar-ink`）引用。
- 改完视觉后跑一次 Slop Diagnostic 打分，并留下 `docs/` 截图基线。

**Don't**
- 不要紫 / 靛 / 渐变网格作为强调色（AI 默认色）。
- 不要给每张卡片都加装饰：图标 topper、彩色左边条、无意义的玻璃模糊。
- 不要把整页做成居中堆叠（center stack）——Hero 可以居中，正文区块左对齐。
- 不要用超大数字填满本该讲产品故事的位置（monument stat）。
- 不要在正文里用「·」分隔的 meta 行，也不要用等宽小标签堆砌装饰。
- 不要引入 shadcn 默认零彩度灰（oklch chroma 0）——本站所有中性色都带蓝灰倾向。
- 不要在改造页面时顺手改 `globals.css` 的品牌令牌；令牌变更必须先改本文件。
- **不要在组件里硬编码颜色**（`rgba(...)` / `#hex` / `text-white`）。
  这是浅色主题最大的回归来源：深色下看不出问题，切到浅色就穿帮。
  硬编码一律换成 `var(--c-*)`。
- **不要用 `dark:` Tailwind 变体**表达主题差异，也不要写 `[color-scheme:dark]`。
- 不要把 `@theme` 改成非 `inline`——那会让浅色覆盖全部失效。

