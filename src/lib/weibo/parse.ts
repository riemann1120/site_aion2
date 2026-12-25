/**
 * 微博正文解析（vblog_system.md §五.1 parse.ts）——
 * @提及（username）与 #话题（#词#，4–32 字，Q4）提取。
 *
 * 解析结果供 DAL createPost 落库：
 *   - mentions → vblog_mention（userId 解析：按 username 查 user_info）
 *   - topics   → vblog_topic（name = '#词'，slug = encodeURIComponent(name)，UNIQUE upsert）
 *                + vblog_post_topic（N:M 关联）
 *
 * 正则约定：
 *   - @提及：@后接 USERNAME_RE 字符（中文/字母/数字/_/-），到下一个非字符或空格为止。
 *   - #话题：#词#（两侧井号），词长 4–32（TOPIC_LEN_MIN/MAX，Q4）；
 *     词内不含 #；长度不满足则视为普通文本（不提取）。
 */

import {
  TAG_MAX_CHARS,
  TAG_MIN_CHARS,
  TOPIC_LEN_MAX,
  TOPIC_LEN_MIN,
} from "./constants";

/** USERNAME_RE（与 definitions.ts 对齐）：中文/字母/数字/_/- */
const USERNAME_CHARS = "[\\p{L}\\p{N}_-]+";

/** @提及（@后接用户名字符串） */
const MENTION_RE = new RegExp(`@(${USERNAME_CHARS})`, "gu");

/** #话题（#词#，词长 4–32） */
const TOPIC_RE = new RegExp(
  `#([^{#}]{${TOPIC_LEN_MIN},${TOPIC_LEN_MAX}})#`,
  "gu",
);

export interface ParsedContent {
  /** @提及用户名（去重，保序） */
  mentions: string[];
  /** 话题词（不含两侧 #，去重，保序） */
  topics: string[];
}

/**
 * 提取正文中的 @提及与 #话题。
 * 去重保序；话题词不满足 4–32 字则跳过（正则已约束，双保险再滤一次）。
 */
export function parseContent(content: string): ParsedContent {
  const mentions: string[] = [];
  const topics: string[] = [];

  for (const m of content.matchAll(MENTION_RE)) {
    const name = m[1];
    if (name && !mentions.includes(name)) mentions.push(name);
  }

  for (const m of content.matchAll(TOPIC_RE)) {
    const word = m[1];
    if (word.length >= TOPIC_LEN_MIN && word.length <= TOPIC_LEN_MAX) {
      if (!topics.includes(word)) topics.push(word);
    }
  }

  return { mentions, topics };
}

/** 话题 name（含两侧 #，vblog_topic.name 格式） */
export function topicName(word: string): string {
  return `#${word}#`;
}

/** 话题 slug（Q4：encodeURIComponent(name)） */
export function topicSlug(word: string): string {
  return encodeURIComponent(topicName(word));
}

/**
 * 显式标签归一（发帖表单的标签输入）：
 * 去掉首尾空白与两侧 #；长度 2–16；不含空白与 #；不合法返回 null。
 */
export function normalizeTagWord(raw: string): string | null {
  const word = raw.trim().replace(/^#+/, "").replace(/#+$/, "").trim();
  if (word.length < TAG_MIN_CHARS || word.length > TAG_MAX_CHARS) return null;
  if (/[#\s]/.test(word)) return null;
  return word;
}

/** 标签输入串（空格 / 逗号 / 顿号分隔）→ 归一后的裸词数组（去重保序；最多 max 个） */
export function parseTagInput(raw: string, max: number): string[] {
  const out: string[] = [];
  for (const piece of raw.split(/[\s,，、]+/)) {
    const w = normalizeTagWord(piece);
    if (w && !out.includes(w)) out.push(w);
    if (out.length >= max) break;
  }
  return out;
}