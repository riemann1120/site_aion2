<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## 文书输出规范（按受众区分）

报告/文书输出区分两类受众，不混用：

1. **决策 / 非技术受众**（提交给决策者、产品、运营的分析报告）：直接产出 **HTML**（必要时再转 PDF，如 `Page.printToPDF`），**跳过 md 中间稿**。要求：打印友好版式、图形用内联 SVG（连接完整、文字不溢出）、结论前置。范例：`agent_process.html` / `agent_process.pdf`。
2. **偏技术记录**（开发日志、调试记录、配置与命令备忘、给编码 agent 的交接）：用 **md**。

