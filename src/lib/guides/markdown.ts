/**
 * 轻量攻略 Markdown 解析器（只覆盖参考站实际出现的结构，见 guides_system.md §2.1）
 *
 * 语法：
 *   ## 标题 / ### 小标题 / #### 金色标签行
 *   普通段落（行内 [文字](url)、**加粗**、*斜体*）
 *   - 列表 / - [Lv 5] 任务清单 / - · 点状列表 / 1. 有序列表
 *   > 提示框
 *   | 键 | 值 | 键值表
 *   :::sources 标题 … ::: 来源面板
 *   :::cards … ::: 链接卡片（- 标题 | 副标题 | CTA | url）
 *   :::faq … ::: 常见问题（### 问 + 答段）
 */

export type GuideBlock =
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "label"; text: string }
  | { type: "p"; text: string }
  | { type: "callout"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "dots"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "checklist"; items: { badge: string; text: string }[] }
  | { type: "table"; rows: { k: string; v: string }[] }
  | { type: "sources"; title: string; items: string[] }
  | {
      type: "cards";
      items: { title: string; sub: string; cta: string; href: string }[];
    }
  | { type: "faq"; items: { q: string; a: string }[] };

function parseFence(
  kind: "sources" | "cards" | "faq",
  head: string,
  lines: string[],
): GuideBlock {
  if (kind === "sources") {
    const title = head.replace(/^:::sources\s*/, "").trim();
    const items = lines
      .map((l) => l.trim())
      .filter((l) => l.startsWith("- "))
      .map((l) => l.slice(2).trim());
    return { type: "sources", title, items };
  }
  if (kind === "cards") {
    const items: { title: string; sub: string; cta: string; href: string }[] = [];
    for (const raw of lines) {
      const l = raw.trim();
      if (!l.startsWith("- ")) continue;
      const parts = l.slice(2).split("|").map((p) => p.trim());
      const href = parts.pop() ?? "";
      const [title = "", sub = "", cta = ""] = parts;
      items.push({ title, sub, cta, href });
    }
    return { type: "cards", items };
  }
  // faq: ### 问 + 答段（多行合并为一段）
  const items: { q: string; a: string }[] = [];
  let q: string | null = null;
  let a: string[] = [];
  const flush = () => {
    if (q !== null) items.push({ q, a: a.join(" ").trim() });
    q = null;
    a = [];
  };
  for (const raw of lines) {
    const l = raw.trim();
    if (!l) continue;
    if (l.startsWith("### ")) {
      flush();
      q = l.slice(4).trim();
    } else if (q !== null) {
      a.push(l);
    }
  }
  flush();
  return { type: "faq", items };
}

export function parseGuideMarkdown(md: string): GuideBlock[] {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const blocks: GuideBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // 围栏块 :::sources / :::cards / :::faq
    if (trimmed.startsWith(":::sources") || trimmed === ":::cards" || trimmed === ":::faq") {
      const kind = trimmed.startsWith(":::sources")
        ? "sources"
        : trimmed === ":::cards"
          ? "cards"
          : "faq";
      const body: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ":::") {
        body.push(lines[i]);
        i++;
      }
      i++; // 跳过闭合 :::
      blocks.push(parseFence(kind, trimmed, body));
      continue;
    }

    if (trimmed.startsWith("## ")) {
      blocks.push({ type: "h2", text: trimmed.slice(3).trim() });
      i++;
      continue;
    }
    if (trimmed.startsWith("### ")) {
      blocks.push({ type: "h3", text: trimmed.slice(4).trim() });
      i++;
      continue;
    }
    if (trimmed.startsWith("#### ")) {
      blocks.push({ type: "label", text: trimmed.slice(5).trim() });
      i++;
      continue;
    }
    if (trimmed.startsWith("> ")) {
      blocks.push({ type: "callout", text: trimmed.slice(2).trim() });
      i++;
      continue;
    }

    // 列表类：连续同种行归为一个块
    if (trimmed.startsWith("- [Lv ") || trimmed.startsWith("- [")) {
      const items: { badge: string; text: string }[] = [];
      while (i < lines.length && lines[i].trim().startsWith("- [")) {
        const t = lines[i].trim().slice(2);
        const m = t.match(/^\[([^\]]+)\]\s*(.*)$/);
        if (m) items.push({ badge: m[1], text: m[2].trim() });
        i++;
      }
      blocks.push({ type: "checklist", items });
      continue;
    }
    if (trimmed.startsWith("- · ")) {
      const items: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("- · ")) {
        items.push(lines[i].trim().slice(4).trim());
        i++;
      }
      blocks.push({ type: "dots", items });
      continue;
    }
    if (trimmed.startsWith("- ")) {
      const items: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("- ")) {
        items.push(lines[i].trim().slice(2).trim());
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }
    if (/^\d+\.\s/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // 键值表
    if (trimmed.startsWith("| ")) {
      const rows: { k: string; v: string }[] = [];
      while (i < lines.length && lines[i].trim().startsWith("| ")) {
        const cells = lines[i]
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());
        if (cells.length >= 2) rows.push({ k: cells[0], v: cells.slice(1).join(" | ") });
        i++;
      }
      blocks.push({ type: "table", rows });
      continue;
    }

    // 普通段落：连续非空且不是新块起始的行
    const para: string[] = [];
    while (i < lines.length) {
      const t = lines[i].trim();
      if (
        !t ||
        t.startsWith("## ") ||
        t.startsWith("### ") ||
        t.startsWith("#### ") ||
        t.startsWith("> ") ||
        t.startsWith("- ") ||
        /^\d+\.\s/.test(t) ||
        t.startsWith("| ") ||
        t.startsWith(":::")
      ) {
        break;
      }
      para.push(t);
      i++;
    }
    if (para.length) blocks.push({ type: "p", text: para.join(" ") });
  }

  return blocks;
}
