#!/usr/bin/env node
/**
 * Guides / Leveling 内容校验脚本
 *
 * 校验项：
 *  1. catalog 中每篇文章在 en / zh 两个语言目录下都有对应的 .md 文件，且无多余文件
 *  2. zh 文件已翻译（不是英文占位副本，含 CJK 字符，且与 en 不同）
 *  3. 两种语言的块序列一致（类型顺序、块数量）
 *  4. 每个块的条目数量一致；checklist 的 badge 序列一致（如 [Lv 1]）
 *  5. 无空文本块 / 空条目；faq 每个问题都有答案；sources / cards 非空
 *  6. 外链 href 集合在两种语言间一致（翻译不得丢链接）
 *
 * 用法：node scripts/guides/verify.mjs   （退出码 0 = 通过）
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CONTENT_DIR = path.join(ROOT, "src", "data", "guides", "content");
const LANGS = ["en", "zh"];

// ---- 与 src/lib/guides/markdown.ts 保持一致的最小解析器（只提取结构） ----

function parseFence(kind, head, lines) {
  if (kind === "sources") {
    const title = head.replace(/^:::sources\s*/, "").trim();
    const items = lines
      .map((l) => l.trim())
      .filter((l) => l.startsWith("- "))
      .map((l) => l.slice(2).trim());
    return { type: "sources", title, items };
  }
  if (kind === "cards") {
    const items = [];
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
  const items = [];
  let q = null;
  let a = [];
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

function parse(md) {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }
    if (trimmed.startsWith(":::sources") || trimmed === ":::cards" || trimmed === ":::faq") {
      const kind = trimmed.startsWith(":::sources") ? "sources" : trimmed === ":::cards" ? "cards" : "faq";
      const body = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ":::") {
        body.push(lines[i]);
        i++;
      }
      i++;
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
    if (trimmed.startsWith("- [")) {
      const items = [];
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
      const items = [];
      while (i < lines.length && lines[i].trim().startsWith("- · ")) {
        items.push(lines[i].trim().slice(4).trim());
        i++;
      }
      blocks.push({ type: "dots", items });
      continue;
    }
    if (trimmed.startsWith("- ")) {
      const items = [];
      while (i < lines.length && lines[i].trim().startsWith("- ")) {
        items.push(lines[i].trim().slice(2).trim());
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }
    if (/^\d+\.\s/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }
    if (trimmed.startsWith("| ")) {
      const rows = [];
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
    const para = [];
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

// ---- 从 catalog.ts 读取文章 slug 列表（避免额外 TS 编译） ----
function readSlugs() {
  const src = fs.readFileSync(path.join(ROOT, "src", "data", "guides", "catalog.ts"), "utf8");
  const slugs = [...src.matchAll(/slug:\s*"([a-z0-9-]+)"/g)].map((m) => m[1]);
  return [...new Set(slugs)];
}

function hrefs(text) {
  return [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
}

function blockHrefs(b) {
  const out = [];
  switch (b.type) {
    case "p":
    case "callout":
      out.push(...hrefs(b.text));
      break;
    case "ul":
    case "dots":
    case "ol":
      b.items.forEach((it) => out.push(...hrefs(it)));
      break;
    case "checklist":
      b.items.forEach((it) => out.push(...hrefs(it.text)));
      break;
    case "table":
      b.rows.forEach((r) => out.push(...hrefs(r.k), ...hrefs(r.v)));
      break;
    case "sources":
      b.items.forEach((it) => out.push(...hrefs(it)));
      break;
    case "cards":
      b.items.forEach((it) => {
        out.push(it.href);
        out.push(...hrefs(it.title), ...hrefs(it.sub), ...hrefs(it.cta));
      });
      break;
    case "faq":
      b.items.forEach((it) => out.push(...hrefs(it.q), ...hrefs(it.a)));
      break;
  }
  return out.filter(Boolean).sort();
}

function blockCount(b) {
  if (Array.isArray(b.items)) return b.items.length;
  if (Array.isArray(b.rows)) return b.rows.length;
  return 1;
}

function emptyProblems(b, where) {
  const errs = [];
  const check = (v, label) => {
    if (typeof v !== "string" || !v.trim()) errs.push(`${where}: 空 ${label}`);
  };
  if (b.type === "h2" || b.type === "h3" || b.type === "label" || b.type === "p" || b.type === "callout") {
    check(b.text, b.type);
  } else if (b.type === "sources") {
    check(b.title, "sources.title");
    if (!b.items.length) errs.push(`${where}: sources 无条目`);
    b.items.forEach((it, idx) => check(it, `sources[${idx}]`));
  } else if (b.type === "cards") {
    if (!b.items.length) errs.push(`${where}: cards 无条目`);
    b.items.forEach((it, idx) => {
      check(it.title, `cards[${idx}].title`);
      check(it.href, `cards[${idx}].href`);
    });
  } else if (b.type === "faq") {
    if (!b.items.length) errs.push(`${where}: faq 无条目`);
    b.items.forEach((it, idx) => {
      check(it.q, `faq[${idx}].q`);
      check(it.a, `faq[${idx}].a`);
    });
  } else if (b.type === "table") {
    if (!b.rows.length) errs.push(`${where}: table 无行`);
    b.rows.forEach((r, idx) => {
      check(r.k, `table[${idx}].k`);
      check(r.v, `table[${idx}].v`);
    });
  } else if (b.type === "checklist") {
    if (!b.items.length) errs.push(`${where}: checklist 无条目`);
    b.items.forEach((it, idx) => {
      check(it.badge, `checklist[${idx}].badge`);
      check(it.text, `checklist[${idx}].text`);
    });
  } else if (Array.isArray(b.items)) {
    if (!b.items.length) errs.push(`${where}: ${b.type} 无条目`);
    b.items.forEach((it, idx) => check(it, `${b.type}[${idx}]`));
  }
  return errs;
}

function main() {
  const slugs = readSlugs();
  const errors = [];
  const warnings = [];

  if (!slugs.length) errors.push("catalog.ts 中未解析到任何 slug");

  for (const lang of LANGS) {
    const dir = path.join(CONTENT_DIR, lang);
    if (!fs.existsSync(dir)) {
      errors.push(`缺少语言目录: ${dir}`);
      continue;
    }
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, ""));
    for (const s of slugs) if (!files.includes(s)) errors.push(`[${lang}] 缺少文件 ${s}.md`);
    for (const f of files) if (!slugs.includes(f)) warnings.push(`[${lang}] 存在 catalog 之外的文件 ${f}.md`);
  }

  let checked = 0;
  for (const slug of slugs) {
    const docs = {};
    for (const lang of LANGS) {
      const p = path.join(CONTENT_DIR, lang, `${slug}.md`);
      if (!fs.existsSync(p)) continue;
      docs[lang] = fs.readFileSync(p, "utf8");
    }
    if (!docs.en || !docs.zh) continue;
    checked++;

    if (docs.en.trim() === docs.zh.trim()) errors.push(`${slug}: zh 与 en 内容完全相同（疑似未翻译的占位副本）`);
    if (!/[\u4e00-\u9fff]/.test(docs.zh)) errors.push(`${slug}: zh 文件中没有中文字符`);
    if (/[\u4e00-\u9fff]/.test(docs.en)) warnings.push(`${slug}: en 文件中出现中文字符`);

    const en = parse(docs.en);
    const zh = parse(docs.zh);
    const enTypes = en.map((b) => b.type).join(",");
    const zhTypes = zh.map((b) => b.type).join(",");
    if (enTypes !== zhTypes) {
      errors.push(`${slug}: 块结构不一致\n    en: ${enTypes}\n    zh: ${zhTypes}`);
      continue;
    }
    if (en.length !== zh.length) {
      errors.push(`${slug}: 块数量不一致 en=${en.length} zh=${zh.length}`);
      continue;
    }

    for (let i = 0; i < en.length; i++) {
      const a = en[i];
      const b = zh[i];
      const where = `${slug} #${i}(${a.type})`;
      if (blockCount(a) !== blockCount(b)) {
        errors.push(`${where}: 条目数不一致 en=${blockCount(a)} zh=${blockCount(b)}`);
      }
      if (a.type === "checklist") {
        const ba = a.items.map((it) => it.badge).join("|");
        const bb = b.items.map((it) => it.badge).join("|");
        if (ba !== bb) errors.push(`${where}: badge 序列不一致 en=[${ba}] zh=[${bb}]`);
      }
      if (a.type === "cards") {
        const ha = a.items.map((it) => it.href).join("|");
        const hb = b.items.map((it) => it.href).join("|");
        if (ha !== hb) errors.push(`${where}: cards href 不一致`);
      }
      const hA = blockHrefs(a).join("\n");
      const hB = blockHrefs(b).join("\n");
      if (hA !== hB) {
        errors.push(`${where}: 链接集合不一致\n    en: ${hA.replace(/\n/g, " ")}\n    zh: ${hB.replace(/\n/g, " ")}`);
      }
      errors.push(...emptyProblems(b, where));
    }
  }

  console.log(`guides verify: 校验 ${checked} 篇文章 × ${LANGS.length} 种语言`);
  if (warnings.length) {
    console.log(`\n⚠ ${warnings.length} 条 warning:`);
    warnings.forEach((w) => console.log("  - " + w));
  }
  if (errors.length) {
    console.error(`\n✗ ${errors.length} 条 error:`);
    errors.forEach((e) => console.error("  - " + e));
    process.exit(1);
  }
  console.log(`\n✓ 全部通过（0 error${warnings.length ? ` / ${warnings.length} warning` : ""}）`);
}

main();
