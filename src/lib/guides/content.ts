import fs from "node:fs";
import path from "node:path";
import { ARTICLES, type GuidesLang } from "@/data/guides/catalog";
import { parseGuideMarkdown, type GuideBlock } from "./markdown";

const SLUGS = new Set(ARTICLES.map((a) => a.slug));
const cache = new Map<string, GuideBlock[]>();

/** 读取并解析某篇文章的正文块（构建期静态生成时调用；未知 slug 返回空数组） */
export function getGuideBlocks(slug: string, lang: GuidesLang): GuideBlock[] {
  if (!SLUGS.has(slug)) return [];
  const key = `${lang}/${slug}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const file = path.join(
    process.cwd(),
    "src",
    "data",
    "guides",
    "content",
    lang,
    `${slug}.md`,
  );
  const md = fs.readFileSync(file, "utf8");
  const blocks = parseGuideMarkdown(md);
  cache.set(key, blocks);
  return blocks;
}

/** 一篇文章的中英双语正文块（两套同时渲染，CSS 按 html[data-guides-lang] 切换显隐） */
export function getGuidePair(slug: string): Record<GuidesLang, GuideBlock[]> {
  return {
    zh: getGuideBlocks(slug, "zh"),
    en: getGuideBlocks(slug, "en"),
  };
}
