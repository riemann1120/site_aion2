import type { CubeRewardItem, CubeRewardsData } from "./types";
import raw from "./cube-rewards.json";

export const cubeRewardsData = raw as CubeRewardsData;

/** 稀有度中文 + 站点令牌色（对齐 DESIGN.md「传说=金 / 史诗=紫 / 稀有=蓝」色阶） */
export const RARITY_META: Record<
  string,
  { zh: string; chip: string; text: string; border: string }
> = {
  Epic: {
    zh: "史诗",
    chip: "border-violet/40 bg-violet/10 text-violet-text",
    text: "text-violet-text",
    border: "border-violet/40",
  },
  Unique: {
    zh: "传说",
    chip: "border-gold/40 bg-gold/10 text-gold-soft",
    text: "text-gold-soft",
    border: "border-gold/40",
  },
  Rare: {
    zh: "稀有",
    chip: "border-azure/40 bg-azure/10 text-azure",
    text: "text-azure",
    border: "border-azure/40",
  },
  Special: {
    zh: "特殊",
    chip: "border-jade/40 bg-jade/10 text-jade",
    text: "text-jade",
    border: "border-jade/40",
  },
  Common: {
    zh: "普通",
    chip: "border-line bg-surface-2 text-ink-dim",
    text: "text-ink-dim",
    border: "border-line",
  },
};

export const REWARD_CATEGORY_ZH: Record<string, string> = {
  Materials: "材料",
  Skins: "外观",
  Wings: "翅膀",
  Consumables: "消耗品",
};

export const cubeRewardItems: CubeRewardItem[] = cubeRewardsData.items;

/** 稀有度展示顺序：Epic → Unique → Rare → Special → Common */
export const RARITY_ORDER = ["Epic", "Unique", "Rare", "Special", "Common"] as const;

/**
 * 稀有度统计（总池 40 种）：
 * 页面展示的 32 个 notable 覆盖 Epic / Unique / Rare / Special；
 * 其余 Common 数量来自参考站 chips（8 种未展示的普通消耗品与材料）。
 */
export function rarityBreakdown(): { rarity: string; count: number; shown: number }[] {
  const shownCount = new Map<string, number>();
  for (const item of cubeRewardItems) {
    shownCount.set(item.rarity, (shownCount.get(item.rarity) ?? 0) + 1);
  }
  const commonHidden =
    (cubeRewardsData.rarityCounts.Common ?? 0) -
    (shownCount.get("Common") ?? 0);
  return RARITY_ORDER.map((rarity) => ({
    rarity,
    shown: shownCount.get(rarity) ?? 0,
    count:
      rarity === "Common"
        ? (shownCount.get("Common") ?? 0) + Math.max(0, commonHidden)
        : (shownCount.get(rarity) ?? 0),
  })).filter((r) => r.count > 0);
}

export const cubeRewardCategories = cubeRewardsData.items.reduce(
  (acc, item) => {
    acc[item.category] = (acc[item.category] ?? 0) + 1;
    return acc;
  },
  {} as Record<string, number>,
);
