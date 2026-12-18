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

- **主按钮**：金色胶囊底 + abyss 深色文字。页面上**只有一个**高强调主按钮。
- **次按钮**：透明底 + 金色描边 + 金色文字。
- **章节标题**：`SectionTitle` 统一负责——金色菱形/短线 + 宽字距标题 + 可选副标 + 右侧「查看全部 →」。
  所有区块的章节标题走同一组件，不要各写各的。
- **卡片**：`bg-surface` + `border-line` + `rounded-lg`；hover 上浮 + 金边。
  同一区块内卡片尺寸/形态要有变化（bento 式混排），不要清一色等大等高。
- **统计数字**：`Geist Mono`，无图标框、发丝分隔线、hover 转金。
  数字是主角，图标只是辅助。
- **徽章 / 胶囊标签**：`rounded-full` + 品质色描边 + 低透明度底 + 同色文字。
- **表单**：`bg-surface-2` 输入框 + `focus:border-gold/60` + `focus:ring-1 focus:ring-gold/40`。
  聚焦环必须是金色，不得换成浏览器默认蓝。
- **徽章稀有度色阶**（词条页已实现，不得随意改动）：
  传说 = 金，史诗 = 紫，稀有 = 蓝，其余 = ink-faint。

## Do's and Don'ts

**Do**
- 新区块先问「这是哪一种表面」：工具页 / 资料页 / 社交流 / 营销页，选对应的结构范式，不要混用。
- 用金色引导视线：一个视口内的高强调元素不超过 2 个。
- 数字、ID、版本号、参数值一律等宽。
- 需要节奏变化时，换区块类型或换底色明暗，而不是只调 padding。
- 改完视觉后跑一次 Slop Diagnostic 打分，并留下 `docs/` 截图基线。

**Don't**
- 不要紫 / 靛 / 渐变网格作为强调色（AI 默认色）。
- 不要给每张卡片都加装饰：图标 topper、彩色左边条、无意义的玻璃模糊。
- 不要把整页做成居中堆叠（center stack）——Hero 可以居中，正文区块左对齐。
- 不要用超大数字填满本该讲产品故事的位置（monument stat）。
- 不要在正文里用「·」分隔的 meta 行，也不要用等宽小标签堆砌装饰。
- 不要引入 shadcn 默认零彩度灰（oklch chroma 0）——本站所有中性色都带蓝灰倾向。
- 不要在改造页面时顺手改 `globals.css` 的品牌令牌；令牌变更必须先改本文件。
