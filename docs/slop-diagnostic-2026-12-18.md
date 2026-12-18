# Slop Diagnostic 报告

**方法**：`claude-design` 的 Slop Diagnostic 10 条自检。诊断与修复分离。
**方法学**：第一轮只诊断不改；第二轮（P0–P2）改完后重新采集数据、重新打分。
**对象**：1440 桌面视口 + 390/360 移动视口 × 4 个页面（首页 / 词条页 / 微博 feed / 搜索页）+ 全站 CSS 静态扫描。
**样本**：`/`（首页）、`/db/item/110120035`（词条页）、`/weibo`（Feed）、`/search?q=a`（搜索页）。

**结论**：

| | 第一轮（2026-12-18 上午） | 第二轮（2026-12-18 下午，P0–P2 后） |
|---|---|---|
| **Slop 评分** | **3 / 10** | **1 / 10** |
| 触发 tell | ①Tech gradient、③Feature-tile grid、⑥Monument stat | ①Tech gradient |
| 构图类 tell（③⑧⑩） | ③ 部分、⑧ 部分、⑩ 触发 | **全部消除** |

---

## 第二轮评分表

| # | Tell | 状态 | 证据 |
|---|---|---|---|
| 1 | Tech gradient | ✅ **仍触发**（唯一触发项） | `.hero-glow` 双径向渐变（金 0.16 + 蓝 0.1）+ `DatabaseSection` 区块内 `blur-3xl` 金色光晕。**刻意保留**：渐变/光晕仅 3 处，透明度 ≤ 0.16，无紫蓝网格，有明确层级用途（Hero + 数据库区） |
| 2 | Generic tech hue | ❌ 不触发 | 强调色金属金 `#d9a93f`（品牌色，非模型默认）；功能色 azure/ember/violet/jade 各有语义位 |
| 3 | Feature-tile grid | ❌ **已消除** | 工具区改 bento（8 列主角 + 4 列条形 + 4 张 3 列小卡）；职业区改 bento（2 张横构图大卡 + 阶梯 4/4/4 → 3/3/3/3）。**删除了虚线「补位卡」**（模板元素）。实测首页 8 区块高度 453 / 801 / 1900 / 454 / 626 / 704 / 607 px，明暗交替，无同构重复 |
| 4 | Accent rail | ❌ 不触发 | 全站仅 2 处 `border-l`，均为 `border-line` 中性色，无彩色装饰条 |
| 5 | Unearned blur | ❌ 不触发 | 8 处 `backdrop-blur` 全是图片/徽章 scrim，有真实遮挡需求；无玻璃拟态卡片 |
| 6 | Monument stat | ❌ **已消除** | 首页统计带保持 2xl–28px mono、无图标框；**P1 未把任何工具改成大数字**（这是本轮刻意避免的修法） |
| 7 | Icon topper | ❌ 不触发 | 无「圆角方块图标居中压在标题上方」模式。工具区图标**左置**，且主角卡是 64/80px 大徽记（横构图），其余 40/44px |
| 8 | Center stack | ❌ **已消除** | `text-band` 字阶仅 BreathBand 一处；BreathBand 组件头写明「全站 ≤1–2 处 / 首页专属 / 社交流禁用」四条约束，规则同时落进 `DESIGN.md` Layout 节与 `globals.css` token 注释。其余 `text-center` 均为空态/表单/页脚，非大字报 |
| 9 | Default type | ❌ 不触发 | Cinzel + Geist + Geist Mono，中文回退宋体/PingFang。**无 Inter** |
| 10 | Wrong surface | ❌ **已消除** | `/weibo` 实测 20 帖 = **10 卡片（配图/转发）+ 10 裸排（纯文本）**，形态真正分化：纯文本帖无边框无底色，靠 hairline 分节；配图帖保留卡片（图片需要边界）。评论预览从独立圆角方块改为贴底轻量行；互动按钮合并为一条 action rail |

**总分 1 / 10。** 唯一触发项 ① 是刻意保留的资产，不是缺陷。

---

## 三轮改动的具体内容

### P0 · `/weibo` 社交流表面类型（tell ⑩）

**问题**：每条帖子都是同一个形态的 `rounded-2xl + border-line + bg-surface/70` 卡片，
无图帖与配图帖无差异 —— 读起来像一列商品列表，不是社区动态。

**修法**（构图层，不改色）：

1. `PostCard` 引入 `surfaceOf(post)` 三档表面判定：
   - `text` — 纯文本（无图、无转发、内容 ≤ 140 字）→ **去卡片**：无边框、无圆角、无底色，靠 `border-b` hairline 分节
   - `media` — 有图或转发 → 保留卡片（图片与嵌套原博需要边界）
   - `card` — 长文（> 140 字）无图 → 保留卡片边框（大段文字需要阅读边界）
2. `CommentPreview` 去掉独立圆角方块（`rounded-xl border bg-surface-2/40`）→
   改为贴底轻量区（上边线交由 action rail 承担，避免双 hairline）
3. `ActionBar` 改为**统一 action rail**：`border-t` hairline + 三个互动钮排一行；
   展开的评论框/转评框加 `basis-full` 独占整行（父 footer 加 `flex-wrap`）
4. `surface` 沿 `PostCard → PostCardFooter → ActionBar` 透传，
   让 text 帖的 rail 画上边线、card 帖不画（避免双线）

**实测**：20 帖 → 10 卡片 + 10 裸排；页高 7101px → 6617px；390/360 无溢出。

### P1 · 首页 Tools / Classes bento 混排（tell ③）

**问题**：工具区 6 张等大卡（首末跨 2 列，中间 4 张权重相同）；职业区 5 列等大卡 ×9 + 1 张虚线补位卡。

**修法**：

- **ToolsSection** → 12 列 bento：构筑规划器跨 8 列（横构图、64/80px 大徽记、金边 = 唯一主强调）、
  裂隙计时器跨 4 列（条形）、其余 4 张各 3 列（40px 图标）。
  行动提示位置也随卡型变化（主角在右下独立行、小卡贴底）。
- **ClassesSection** → 12 列阶梯：前 2 个职业（剑星/守护星）跨 6 列 + `aspect-[4/3]` 横构图 + `text-h2` 大标题；
  其余按 4/4/4 → 3/3/3/3 分配，`aspect-[3/4]` 竖构图。
  **删除虚线「更多职业敬请期待」补位卡**，改为一行克制引导
  （指向 SectionTitle 的「全部职业 →」）。

**刻意避免**：没有把任何卡片改成超大数字（那是 tell ⑥），
主角靠**尺寸 + 构图方向 + 金边**建立，而非 monument stat。

### P2 · 约束居中大字报（tell ⑧）

**问题**：`BreathBand`（全出血大图 + 居中大字报）本身没问题，风险在**被复制** ——
一旦每个长页面中间都插一条，就会变成「每页中间插一条居中标语」的模板套路。

**修法**（约束固化，不改实现）：

1. `BreathBand.tsx` 文件头写明四条约束：全站 ≤ 1–2 处、首页专属（社交流/工具流禁用）、
   `text-band` 字阶专用、需第二处时换表面而非复制。
2. `globals.css` 的 `text-hero` / `text-band` token 注释标注「仅 Hero.tsx / 仅 BreathBand.tsx」。
3. `DESIGN.md` Layout 节新增「呼吸区（BreathBand）约束」小节，写明规则与理由。

---

## 不用修的地方（刻意保留）

- **Hero 居中**：Editorial 变体（罗列斯/Tesla 风格）配合 Cinzel 大写，识别度高。
- **词条页 `693 – 937` 大数字**：词条主指标（攻击力），语义必需，不是 monument stat。
- **金色光晕 3 处**：透明度 ≤ 0.16，有明确层级用途，不是「aurora mesh」铺满。
- **圆角分布**：`rounded-full` 69 / `rounded-2xl` 34 / `rounded-lg` 32 / `rounded-xl` 13 /
  `rounded-sm` 9 / `rounded-md` 6 —— 层级清晰，非「全站一刀切」。
- **首页统计带数字**：无图标框、发丝分隔、hover 转金。

---

## 顺带修的 a11y 缺陷（不在 slop 10 条内）

`--color-ink-faint` 原值 `#5f6a85` 在 abyss 底对比度仅 **3.64:1**（低于 WCAG AA 4.5:1），
全站 77 处使用（面包屑 / 时间戳 / 次要标签）。

已上调至 `#7d89a6`（abyss 5.62 / surface 5.25 / surface-2 4.79 / abyss-deep 5.76，全底色达标），
层级差仍保留（ink 16.6 → ink-dim 7.9 → ink-faint 5.6）。详见 `DESIGN.md` Colors 节。

---

## 验证记录

- `npx tsc --noEmit` → 0 error
- `npm run lint` → 0 error（2 个原有 smoke unused warning）
- `npm run build` → 绿（`/login` ƒ、`/recover` ◐、ƒ Proxy）
- `npm run smoke` → **139 ✓**
- `npx @google/design.md lint DESIGN.md` → **0 error / 0 warning**
- 1440 截图 vision 复核（工具区 / 职业区 / 微博页）
- 390 / 360 移动视口：`scrollWidth == clientWidth`（无横向溢出），无元素重叠

---

## 结论

现有站点**不是 AI 模板站**。P0–P2 处理后，构图类 tell（③⑧⑩）全部消除，
Slop 评分从 **3/10 降到 1/10**，唯一触发项是有意保留的品牌资产（首屏金色光晕）。

后续若要继续压到 0，可动用的只有 ①（拆掉 Hero 光晕），
但那会损失首屏氛围 —— **不推荐**，评分 1/10 已是健康区间。
后续新增页面时，请按 `DESIGN.md` 的表面类型表选范式，
并遵守 `AGENTS.md`「美术/视觉改动规则」：改完重跑本诊断。
