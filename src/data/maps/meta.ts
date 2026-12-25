import type {
  Faction,
  MapCategory,
  MapKey,
  MapManifest,
  MapSubtype,
  MarkerRank,
} from "./types";
import manifestJson from "./manifest.json";

/** 由 scripts/maps/sync.mjs 生成的资源汇总（版本戳 / 计数 / 体积） */
export const mapManifest = manifestJson as MapManifest;

export interface MapMeta {
  key: MapKey;
  /** 参考站原图名（实体名保留英文） */
  label: string;
  faction: Faction;
  /** 是否来自韩/台服客户端（v110） */
  krTw: boolean;
  cols: number;
  rows: number;
  tile: number;
}

/** 8 张地图（顺序即选择器顺序：Elyos → Asmodian → Abyss，每阵营主线图在前、新手图在后） */
export const MAP_LIST: MapMeta[] = [
  { key: "World_L_A", label: "Verteron", faction: "light", krTw: false, cols: 8, rows: 8, tile: 1024 },
  { key: "World_L_B", label: "Eltnen", faction: "light", krTw: true, cols: 8, rows: 8, tile: 1024 },
  { key: "World_L_Starter", label: "Poeta", faction: "light", krTw: false, cols: 4, rows: 4, tile: 1024 },
  { key: "World_D_A", label: "Altgard", faction: "dark", krTw: false, cols: 8, rows: 8, tile: 1024 },
  { key: "World_D_B", label: "Morheim", faction: "dark", krTw: true, cols: 8, rows: 8, tile: 1024 },
  { key: "World_D_Starter", label: "Ishalgen", faction: "dark", krTw: false, cols: 5, rows: 5, tile: 1024 },
  { key: "Abyss_Reshanta_A", label: "Chaotic Lower Reshanta", faction: "abyss", krTw: false, cols: 4, rows: 4, tile: 1024 },
  { key: "Abyss_Reshanta_B", label: "Chaotic Middle Reshanta", faction: "abyss", krTw: true, cols: 2, rows: 2, tile: 1024 },
];

export const MAP_META: Record<MapKey, MapMeta> = Object.fromEntries(
  MAP_LIST.map((m) => [m.key, m]),
) as Record<MapKey, MapMeta>;

export const DEFAULT_MAP: MapKey = "World_L_A";

export const FACTIONS: Record<
  Faction,
  {
    label: string;
    glyph: string;
    /** 侧栏/正文用语义文字色（走主题令牌） */
    text: string;
    dot: string;
  }
> = {
  light: { label: "天族", glyph: "☀", text: "text-gold-soft", dot: "bg-gold-soft" },
  dark: { label: "魔族", glyph: "☾", text: "text-ember", dot: "bg-ember" },
  abyss: { label: "深渊", glyph: "✦", text: "text-violet", dot: "bg-violet" },
};

/** 分类中文名（数据里 label 为英文） */
export const CATEGORY_LABELS: Record<string, string> = {
  location: "地点",
  collection: "收集物",
  gathering: "采集",
  monster: "怪物",
  npc: "NPC",
  creature: "生物",
  quest: "任务",
};

/** 子类中文名（实体/采集物名保留英文；通用词译中文） */
export const SUBTYPE_LABELS: Record<string, string> = {
  // 地点
  battlefield: "战场",
  occupation: "占领据点",
  seal: "封印",
  teleport: "传送点",
  village: "村庄",
  fortress: "要塞",
  landmark: "地标",
  // 收集物
  hiddenCube: "隐藏方块",
  monolithMaterial: "巨石材料",
  // 生物 / 怪物
  namedBoss: "命名首领",
  creatureFeral: "兽性",
  creatureIntellect: "智性",
  creatureNature: "自然",
  creatureSpecial: "特殊",
  npc: "NPC",
  // 采集（通用类）
  gatheringFood: "食材",
  gatheringHerb: "药草",
  gatheringOre: "矿石",
  gatheringResource: "资源",
};

/**
 * 可勾选（完成度追踪）的子类：
 * - 数据里 canComplete=true（monolithMaterial / namedBoss）
 * - 隐藏方块：参考站数据标 false，但隐藏方块专题页承诺「逐个勾选、按区域显示完成度」，
 *   本站统一设为可勾选（maps_system.md §3.5，有意改进）。
 */
export function isCompletable(subtype: Pick<MapSubtype, "key" | "canComplete">): boolean {
  return subtype.key === "hiddenCube" || !!subtype.canComplete;
}

/** 分类的语义色（侧栏圆点 / 图例）：走主题令牌类名 */
export const CATEGORY_DOT: Record<string, string> = {
  location: "bg-gold-soft",
  collection: "bg-violet",
  gathering: "bg-jade",
  monster: "bg-ember",
  npc: "bg-azure",
  creature: "bg-ember",
  quest: "bg-azure",
};

/** 分类在**地图画布**上的固定色（canvas 恒深底，不随主题翻转；由 globals.css 令牌提供） */
export const CATEGORY_PIN_VAR: Record<string, string> = {
  location: "var(--c-map-pin-location)",
  collection: "var(--c-map-pin-collection)",
  gathering: "var(--c-map-pin-gathering)",
  creature: "var(--c-map-pin-creature)",
  monster: "var(--c-map-pin-monster)",
  npc: "var(--c-map-pin-npc)",
  quest: "var(--c-map-pin-quest)",
};

export function categoryLabel(name: string): string {
  return CATEGORY_LABELS[name] ?? name;
}

export function subtypeLabel(subtype: { key: string; label: string }): string {
  return SUBTYPE_LABELS[subtype.key] ?? subtype.label;
}

/** 怪物族群（数据 ct → 图例名 / 颜色） */
export const CREATURE_FAMILIES: {
  key: string;
  label: string;
  color: string;
}[] = [
  { key: "Intellect", label: "智性 · Cogni", color: "#7aa2ff" },
  { key: "Nature", label: "自然 · Natura", color: "#7bd88f" },
  { key: "Feral", label: "兽性 · Fera", color: "#e0708a" },
  { key: "Special", label: "特殊 · Special", color: "#e0b35f" },
  { key: "Trans", label: "异变 · Varian", color: "#c39bff" },
];

/** 怪物族群中文（弹窗元信息用） */
export const CREATURE_FAMILY_LABEL: Record<string, string> = {
  Intellect: "智性",
  Nature: "自然",
  Feral: "兽性",
  Special: "特殊",
  Trans: "异变",
};

export const RANK_LABEL: Record<MarkerRank, string> = {
  normal: "普通",
  named: "命名",
  elite: "精英",
};

/** 区域 key（驼峰）→ 可读名（弹窗里显示区域用，实体名保留英文） */
export function regionKeyToName(key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}

/** 收集类子类在侧栏的展示顺序：隐藏方块优先 */
export function sortedSubtypes(cat: MapCategory): MapSubtype[] {
  return cat.subtypes;
}
