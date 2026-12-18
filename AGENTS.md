<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## 美术/视觉改动规则（站点主美术 skill = claude-design）

本项目的美术风格**不再由 `premium-web-design` 控制**，改由 `claude-design` 主导 + `DESIGN.md` 约束。
两个 skill 都在本机：`~/.hermes/skills/creative/claude-design/`（审美流程 + Slop Diagnostic）、
`~/.hermes/skills/creative/design-md`（可选；`~/.hermes/hermes-agent/optional-skills/creative/design-md/`）。

### 动手前（必读）

1. **先读 `DESIGN.md`**（项目根目录，Google `design.md` 规范）。它是本站的**唯一设计系统真相源**：
   abyss/gold/ink 令牌、字阶、Cinzel + Geist + Geist Mono 字体分工、圆角层级、组件规则、Do's & Don'ts。
   `design-tokens.json`（DTCG）与 `design-tokens.theme.css`（Tailwind v4 `@theme`）是它的机器可读导出物，由
   `npx @google/design.md export` 生成，**不要手改**——改完 `DESIGN.md` 重新导出。
2. **设计令牌只从 `src/app/globals.css` 的 `@theme` 读取**，不要在组件里写死 hex。
   要改令牌：先改 `DESIGN.md` → 再改 `globals.css` → 再 `npx @google/design.md lint DESIGN.md`（必须 0 error / 0 warning）。
3. **先定"表面类型"**（工具页 / 资料页 / 社交流 / 营销页），再选结构范式。不要把四种范式混着做。

### 流程（claude-design 的核心方法）

- **诊断与修复分离**：不要一边审计一边改。先跑 Slop Diagnostic 打分并写下报告（分数 + 触发的 tell + 修复方向），再动手。
- **Slop Diagnostic 10 条**：①Tech gradient ②Generic tech hue ③Feature-tile grid ④Accent rail
  ⑤Unearned blur ⑥Monument stat ⑦Icon topper ⑧Center stack ⑨Default type ⑩Wrong surface。
  ③⑧⑩ 是**构图问题**（改布局），①②⑨ 是**配色/字体问题**，④⑤⑥⑦ 是**删装饰**。
  修完重新打分，③⑧⑩ 仍在触发就不算完成。
- **先读源码再设计**：`globals.css`、`src/components/`、`src/app/` 的实际实现是视觉语汇来源，不要凭想象造。
- **克制优先**：本站是资料工具，氛围让位于可读。一个视口内高强调元素 ≤ 2 个。

### 改完（质量闸门）

```bash
npm run lint && npx tsc --noEmit && npm run build
npx @google/design.md lint DESIGN.md        # 必须 0 error / 0 warning
```

视觉验证：390 / 360 / 1440 三视口截图 → vision 逐区复核 → 截图存 `docs/` 作基线。
改动 `globals.css` 的令牌后，**必须**检查 `ink-dim` / `ink-faint` 的 WCAG 对比度
（`ink-faint` 在 abyss 底必须 ≥ 4.5:1，见 `DESIGN.md` Colors 节）。

## 文书输出规范（按受众区分）

报告/文书输出区分两类受众，不混用：

1. **决策 / 非技术受众**（提交给决策者、产品、运营的分析报告）：直接产出 **HTML**（必要时再转 PDF，如 `Page.printToPDF`），**跳过 md 中间稿**。要求：打印友好版式、图形用内联 SVG（连接完整、文字不溢出）、结论前置。范例：`agent_process.html` / `agent_process.pdf`。
2. **偏技术记录**（开发日志、调试记录、配置与命令备忘、给编码 agent 的交接）：用 **md**。

