/**
 * 条目 schema（Tier 1：TS 类型即 schema，tsc 编译即校验）
 * 批量采集阶段可切换为 JSON + 校验脚本，字段保持一致。
 */

/** 字段置信度：high=多源一致/机器可读；medium=单源或推断；low=agent 推测，需人工确认 */
export type Confidence = "high" | "medium" | "low";

export interface ItemStat {
  label: string;
  value: string;
}

export interface SoulInscriptionOption {
  label: string;
  range: string;
}

export interface SourceRef {
  name: string;
  url: string;
  note?: string;
}

export interface RelatedItem {
  name: string;
  id?: string;
  note?: string;
}

export interface ChangelogEntry {
  date: string;
  text: string;
  by: string;
}

export interface ItemEntry {
  /** 游戏内物品 ID（主键，跨版本稳定） */
  id: string;
  /** URL slug */
  slug: string;
  name: string;
  nameEn?: string;
  rarity: string;
  /** 武器/装备大类 */
  category: string;
  /** 可装备职业 */
  classes: string[];
  itemLevel: number;
  equipLevel: number;
  race?: string;
  tradeable: boolean;
  storage: boolean;
  disassemble: boolean;
  manastoneSlots: number;
  theostoneSlots: number;
  soulInscriptionOptions: number;
  appearance?: string;
  stats: ItemStat[];
  soulInscriptionPool: SoulInscriptionOption[];
  acquisition?: { text: string; confidence: Confidence };
  related: RelatedItem[];
  /** public/ 下图片路径 */
  icon: string;
  sources: SourceRef[];
  changelog: ChangelogEntry[];
  createdAt: string;
  updatedAt: string;
}
