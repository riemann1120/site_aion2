import {
  GUIDE_ARTICLES,
  LEVELING_ARTICLES,
  type ArticleMeta,
  type LText,
} from "@/data/guides/catalog";

export interface RelatedLink {
  href: string;
  label: LText;
}

const ALL_GUIDES: RelatedLink = {
  href: "/guides",
  label: { zh: "全部指南", en: "All Guides" },
};
const ALL_LEVELING: RelatedLink = {
  href: "/leveling",
  label: { zh: "全部升级指南", en: "All Leveling Guides" },
};
const WORLD_MAP: RelatedLink = {
  href: "/maps",
  label: { zh: "世界地图", en: "World Map" },
};
const HIDDEN_CUBES: RelatedLink = {
  href: "/maps/hidden-cubes",
  label: { zh: "隐藏方块", en: "Hidden Cubes" },
};

/** 正文页「继续探索」链接：同组相邻篇 + 交叉阵营同段 + 索引 + 站内工具 */
export function relatedFor(article: ArticleMeta): RelatedLink[] {
  const out: RelatedLink[] = [];
  const push = (a: ArticleMeta) => {
    out.push({
      href: `/${a.section}/${a.slug}`,
      label: {
        zh: a.navLabel.zh,
        en: a.navLabel.en,
      },
    });
  };

  if (article.section === "guides") {
    for (const a of GUIDE_ARTICLES) {
      if (a.slug !== article.slug && out.length < 4) push(a);
    }
    out.push(ALL_GUIDES, WORLD_MAP, HIDDEN_CUBES);
    return out;
  }

  // leveling：同阵营相邻（上一篇 / 下一篇）
  const siblings = LEVELING_ARTICLES.filter(
    (a) => a.faction === article.faction,
  );
  const idx = siblings.findIndex((a) => a.slug === article.slug);
  const prev = idx > 0 ? siblings[idx - 1] : null;
  const next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;
  if (prev) push(prev);
  if (next) push(next);
  // 另一阵营同等级段
  const mirror = LEVELING_ARTICLES.find(
    (a) =>
      a.faction !== article.faction &&
      a.badge?.en === article.badge?.en,
  );
  if (mirror) push(mirror);
  out.push(ALL_LEVELING, WORLD_MAP, HIDDEN_CUBES);
  return out;
}

/** 索引页底部「相关」链接 */
export const GUIDES_INDEX_RELATED: RelatedLink[] = [
  { href: "/#classes", label: { zh: "职业与种族", en: "Classes & Races" } },
  { href: "/maps", label: { zh: "交互地图", en: "Interactive Maps" } },
  { href: "/#database", label: { zh: "物品数据库", en: "Item Database" } },
  { href: "/#tools", label: { zh: "全部工具", en: "All Tools" } },
];

export const LEVELING_INDEX_RELATED: RelatedLink[] = [
  { href: "/#classes", label: { zh: "职业与种族", en: "Classes & Races" } },
  { href: "/#tools", label: { zh: "构筑计算器", en: "Build Calculator" } },
  { href: "/#database", label: { zh: "物品数据库", en: "Item Database" } },
  { href: "/maps", label: { zh: "交互地图", en: "Interactive Maps" } },
];
