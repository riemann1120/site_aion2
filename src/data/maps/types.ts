/**
 * 地图系统数据类型（maps_system.md §六）
 * 静态数据位于 public/maps/data/{map}.json（由 scripts/maps/sync.mjs 生成）。
 */

export type MapKey =
  | "World_L_A"
  | "World_L_B"
  | "World_L_Starter"
  | "World_D_A"
  | "World_D_B"
  | "World_D_Starter"
  | "Abyss_Reshanta_A"
  | "Abyss_Reshanta_B";

export type Faction = "light" | "dark" | "abyss";

export type MarkerRank = "normal" | "named" | "elite";

export interface MapSubtype {
  key: string;
  label: string;
  icon?: string;
  scale?: number;
  canComplete?: boolean;
}

export interface MapCategory {
  name: string;
  label: string;
  defaultOn?: boolean;
  subtypes: MapSubtype[];
}

export interface MapMarker {
  id: string;
  /** 实体名（v1 保留英文原名；预留 nameZh 供国服译名回填） */
  n: string;
  nameZh?: string;
  /** 分类 name */
  c: string;
  /** 子类 key */
  s: string;
  x: number;
  y: number;
  /** 区域 key（如 EllunRiverMarsh） */
  r?: string;
  /** 等级（怪物 / NPC） */
  lv?: number;
  /** 品阶（怪物 / NPC） */
  rank?: MarkerRank;
  /** 族群（Intellect / Feral / Nature / Special / Trans） */
  ct?: string;
  /** 立绘相对路径（portraits/ 下） */
  por?: string;
  /** 掉落表 key（drops[k]） */
  k?: string;
}

export interface MapRegion {
  name: string;
  borders: [number, number][][];
}

export interface MapData {
  map: MapKey;
  faction: Faction;
  cols: number;
  rows: number;
  tile: number;
  categories: MapCategory[];
  markers: MapMarker[];
  regions: MapRegion[];
  drops: Record<string, string[]>;
}

export interface CubeRewardItem {
  id: string;
  name: string;
  rarity: string;
  color: string;
  category: string;
}

export interface CubeRewardsData {
  source: string;
  extractedAt: string;
  totalItems: number;
  shownItems: number;
  rarityCounts: Record<string, number>;
  items: CubeRewardItem[];
}

export interface MapManifestEntry {
  krTw: boolean;
  cols: number;
  rows: number;
  tile: number;
  tiles: number;
  hasData: boolean;
  markers: number;
  hiddenCubes: number;
  regions: number;
  drops: number;
  dataBytes: number;
}

export interface MapManifest {
  source: string;
  sourceUrl: string;
  extractedAt: string;
  syncedAt: string;
  tileQuality: number;
  dataNote: string;
  cubeRewardsTotal: number;
  cubeRewardsShown: number;
  cubeZones: { map: MapKey; hiddenCubes: number }[];
  totals: {
    maps: number;
    mapsWithData: number;
    markers: number;
    hiddenCubes: number;
    tiles: number;
  };
  maps: Record<MapKey, MapManifestEntry>;
  tileBytes: number;
  originalTileBytes: number;
  publicBytes: number;
}
