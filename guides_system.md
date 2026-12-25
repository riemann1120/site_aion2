---
title: 攻略系统（Guides & Leveling）— 子系统 SSOT（规划与实施）
target: 全量复刻 /guides（7 篇）+ /leveling（10 篇）+ 中英双语切换
date: 2026-12-25
status: 实施中
---

# 攻略系统（Guides & Leveling）— 子系统 SSOT

> 作用等同 `plan.md` / `user_system.md` / `vblog_system.md` / `maps_system.md`：承载攻略系统的规划与实施。
> 本模块为**纯静态内容模块**：不建表、不用 Redis / 会话 / Server Action；全部内容入库为 Markdown（zh + en 两套）。

---

## 一、定位与目标

### 1.1 定位

复刻参考站 **aion2hub.com** 的 **Guides** 模块（两块）：

| 路由 | 名称 | 参考站 | 形态 |
|---|---|---|---|
| `/guides` | 指南索引（Guides） | https://aion2hub.com/guides | 资料索引页：7 篇发布/上线向指南卡片 |
| `/guides/[slug]` | 指南正文 | `/guides/aion-2-*`（7 篇） | 长文资料页：分节 + 检查清单 + 表格 + 来源面板 + FAQ |
| `/leveling` | 升级索引（Leveling） | https://aion2hub.com/leveling | 资料索引页：天族 / 魔族两阵营 × 5 个等级段卡片 |
| `/leveling/[slug]` | 升级正文 | `/leveling/{elyos,asmodian}-levels-*`（10 篇） | 长文攻略页：任务清单 + 藏身处 / 要塞 + 装备强化 + FAQ |

参考站导航：**Guides 为可展开菜单**，分 **GUIDES** 与 **LEVELING** 两组；本站 Nav 复刻为「攻略」下拉菜单（桌面 hover/focus 展开；移动端折叠面板），分组「指南 / 升级」。

### 1.2 双语（核心需求）

- 参考站全英文；本站做**中英双语**：默认 **中文**，右上角一个切换按钮（`中文 | EN`）即时切换。
- 切换范围：攻略模块的索引页与正文页（标题、导语、正文、FAQ、按钮/标签文案、面包屑）。
- 实现：**两套内容同时服务端渲染**，用 `<html data-guides-lang>` + CSS 控制显隐；语言偏好存 `localStorage["aion2-guides-lang"]`，首帧前内联脚本写入属性（与主题脚本同模式），无闪烁、无 hydration mismatch、页面保持静态（Cache Components 友好）。
- 站内导航（Nav / Footer）保持中文不变（英文只是内容层的补充阅读模式）。

### 1.3 内容清单（全量）

**Guides（7 篇）**：release-date、launch-trailer、free-to-play、wallpapers、system-requirements、pre-registration、download。

**Leveling（10 篇）**：
- 天族 Elyos：1–10、10–25、25–40、40–45（Krao Cave 准备）、45–50（Eltnen，第一章，未开放）
- 魔族 Asmodian：1–10、10–25、25–40、40–45（Krao Cave 准备）、45–50（Morheim，第一章，未开放）

参考站共约 2.1 万英文词；无插图（仅壁纸页 3 张外链渐变卡）；全部为结构化文本（h2/h3、段落、清单、表格、FAQ、来源链接）。

---

## 二、内容数据设计

### 2.1 轻量攻略 Markdown（`src/data/guides/content/{zh,en}/{slug}.md`）

只覆盖参考站实际出现的结构，避免引入完整 Markdown 解析器：

| 语法 | 渲染 |
|---|---|
| `## 标题` | 分节标题（金色 Cinzel） |
| `### 小标题` | 节内小标题 |
| `#### 文本` | 金色小标签行（如 `Level 10 · 1,250 Enhance Stones each`） |
| 普通段落 | 正文段落（行内支持 `[文字](url)`、`**加粗**`、`*斜体*`） |
| `- 条目` | 无序列表 |
| `- [Lv 5] **任务名** — 说明` | 任务检查清单（等级徽章 + 加粗任务名 + 灰色说明） |
| `- · 条目` | 点状横排列表（藏身处名等） |
| `1. 条目` | 有序列表 |
| `> 文本` | 提示框（callout，如「第一章内容尚未开放」） |
| `\| 键 \| 值 \|` 连续行 | 键值表（最低 / 推荐配置） |
| `:::sources 标题` … `:::` | 来源面板（外链列表） |
| `:::cards` … `:::` | 链接卡片网格（壁纸页 3 张：`标题 \| 副标题 \| CTA \| url`） |
| `:::faq` … `:::`（`### 问` + 答段） | 常见问题（`<details>` 折叠卡片） |

### 2.2 目录与元数据（`src/data/guides/catalog.ts`）

- `GUIDES_INDEX` / `LEVELING_INDEX`：索引页 eyebrow / h1 / 导语（zh+en）。
- `ARTICLES: ArticleMeta[]`：slug、section（guides / leveling）、阵营、等级段徽章、是否未开放、eyebrow / title / desc / lead / updated / navLabel（均 `{ zh, en }`）。
- 英文正文由 `scripts/guides/extract.py` 从参考站 HTML 快照自动抽取为上述 Markdown；中文为人工翻译（结构一一对应，可用脚本校验块结构一致）。

### 2.3 链接策略（避免 404）

- 站内保留：`/guides*`、`/leveling*`、`/maps*`。
- 站内改写：`/classes` → `/#classes`；`/tools/*` → `/#tools`；`/database*` → `/#database`。
- 其余站内链接（`/news/*`、`/tools/xxx` 等本站不存在的路由）→ 降级为纯文本。
- 外部链接：新窗口打开 + `rel="noopener noreferrer"`。

---

## 三、页面与视觉（对齐 DESIGN.md）

**表面类型**：`/guides`、`/leveling` = 资料索引页；正文 = 长文资料页。不做营销式大图 / 居中堆叠。

- 索引页：`max-w-5xl`；eyebrow（金线 + 菱形 + 英文小标）+ h1 + 导语 + 右上角语言切换；卡片两列（`sm:grid-cols-2`）圆角细边面板（标题 / 摘要 / 「阅读指南 →」）；升级页按阵营分组（天族金 / 魔族橙）带等级徽章与「尚未开放」标记；底部「相关」胶囊链接行。
- 正文页：`max-w-3xl`；面包屑（指南 / 标题）→ eyebrow → h1 → 导语 → 「更新于」；分节正文；FAQ 折叠卡片；「继续探索」相关链接 + 返回索引。
- 语言切换：胶囊按钮 `中文 | EN`（`aria-pressed`），位于页头右侧（索引页）与面包屑行右侧（正文页）。
- 复用既有令牌（abyss / gold / ink / line / surface / azure / ember），不新增颜色令牌（无需改 DESIGN.md）。

---

## 四、目录结构

```
src/app/guides/page.tsx                 # 指南索引
src/app/guides/[slug]/page.tsx          # 指南正文（generateStaticParams）
src/app/leveling/page.tsx               # 升级索引
src/app/leveling/[slug]/page.tsx        # 升级正文（generateStaticParams）
src/components/guides/GuideContent.tsx  # Markdown 块渲染器（服务端）
src/components/guides/GuideCard.tsx     # 索引卡片
src/components/guides/ArticleView.tsx   # 正文外壳（面包屑/标题/双语/相关/返回）
src/components/guides/LangToggle.tsx    # 语言切换（客户端）
src/components/guides/lang-store.ts     # 语言状态（外部 store + useSyncExternalStore）
src/components/guides/related.ts        # 「继续探索」链接生成
src/data/guides/catalog.ts              # 元数据（zh + en）
src/data/guides/content/{zh,en}/*.md    # 17 × 2 篇正文
src/lib/guides/content.ts               # 读取 + 解析（构建期静态）
src/lib/guides/markdown.ts              # 轻量 Markdown → 块模型
scripts/guides/extract.py               # 参考站 HTML → 英文 Markdown + 元数据（刷新用）
```

Nav（`src/components/Nav.tsx`）：新增「攻略」可展开菜单（桌面两列：指南 / 升级；移动端折叠面板）；root layout 首帧脚本追加 `aion2-guides-lang` 读取。

---

## 五、质量闸门

```bash
npm run lint && npx tsc --noEmit && npm run build
node scripts/guides/verify.mjs          # 结构校验：17×2 篇齐全、块类型对齐、链接合法、无残留标记
```

- 视觉验证：390 / 360 / 1440 × 深/浅双主题 × 中/英，Chrome headless + CDP 截图存 `docs/guides-baseline/`；0 横向溢出、0 破图、0 console error。
- 内容验证：中文默认显示；切换 EN 后标题/导语/正文/FAQ 全英文；刷新后偏好保持；导航下拉两组链接全部可达（无 404）。

---

## 六、进度记录

- **2026-12-25（第一轮 · 参考站拆解 + 全量复刻）**
  - ✅ 拆解 aion2hub.com/guides（7 篇）与 /leveling（10 篇）：约 2.1 万英文词、无插图、结构化文本；导航 Guides 为双组展开菜单（GUIDES / LEVELING）。
  - ✅ 英文正文自动抽取为轻量攻略 Markdown（`scripts/guides/extract.py`）；中文翻译 17 篇 + 元数据。
  - ✅ 页面 / 组件 / 语言切换 / Nav 下拉 / 校验脚本 / 截图基线。
- **2026-12-25（第二轮 · 中文正文翻译 + 全量验证）**
  - ✅ 17 篇 `zh/*.md` 全部由英文占位替换为中文正文（约 2.1 万词对照翻译，保留块结构 / badge / 链接）；术语：Daeva=守护者、Daevanion=德瓦尼恩、Stigma=烙印、Arcana=阿尔卡纳、Enhance Stone=强化石、Kina=基纳、Combat Power=战力、Krao Cave=克拉奥洞穴、Hideout=藏身处、Stronghold=要塞、Verteron=贝尔特伦、Morheim=莫尔海姆、Poeta=波埃塔、Altgard=阿尔特盖德、Ishalgen=伊斯拉根、Cantas Valley=坎塔斯山谷。
  - ✅ `scripts/guides/verify.mjs`：17×2 文件齐全、zh 非占位（含 CJK 且与 en 不同）、块类型序列与条目数对齐、checklist badge 序列一致、cards href 一致、每块外链集合一致、无空块。结果：**17 篇 × 2 语言全部通过（0 error；1 warning：en/release-date 原文含中文游戏名「永恒之塔2」，属源内容）**。
  - ✅ `/guides/[slug]`、`/leveling/[slug]` 加 `export const instant = false`（Next 16.5 对 params 访问的 instant-shell-url-data 校验，与 `search`/`login`/`account` 同做法）→ dev console 0 error。
  - ✅ 质量闸门：lint 0 error（仅既有 smoke 2 warning）/ tsc 0 错 / build 39/39 静态页；CDP 验证 **371 项全过**：7 个代表页面 × 1440/390/360 × 深/浅 × 默认中文（zh 可见、en 不可见、无溢出、0 console error）；1440 切 EN 后仅英文可见且无中文残留、刷新保持偏好、切回中文；移动端「菜单 → 攻略」展开；导航全部 20 个指南/升级链接 200。截图基线 `docs/guides-baseline/`（27 张）。
