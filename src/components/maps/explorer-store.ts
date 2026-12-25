/**
 * 世界地图探索器状态（外部 store + useSyncExternalStore）
 *
 * 为什么不放组件 useState + useEffect：
 * - 项目 lint 开启 react-hooks/set-state-in-effect（effect 内同步 setState 报错）；
 * - 外部 store 天然承载：URL 深链（?map/?show/?marker）、localStorage 进度、
 *   地图数据按图懒加载缓存、筛选状态、聚焦请求。
 * 服务端快照恒为初始态（无 window），客户端首帧后由 bootExplorer() 接管。
 */
import type { MapData, MapKey, MapMarker } from "@/data/maps/types";
import { DEFAULT_MAP, MAP_META, isCompletable } from "@/data/maps/meta";
import {
  clearProgress as clearStoredProgress,
  getProgressSnapshot,
  progressSetFor,
  toggleProgress,
} from "./progress-store";

export interface MapFilter {
  catOn: Set<string>;
  subOff: Set<string>;
  search: string;
  showCompleted: boolean;
  showRegions: boolean;
}

export interface FocusRequest {
  id: string;
  seq: number;
}

export interface ExplorerState {
  booted: boolean;
  activeMap: MapKey;
  data: MapData | null;
  loading: boolean;
  error: string | null;
  filter: MapFilter;
  progress: Set<string>;
  focusRequest: FocusRequest | null;
}

const EMPTY_FILTER: MapFilter = {
  catOn: new Set(),
  subOff: new Set(),
  search: "",
  showCompleted: true,
  showRegions: true,
};

const SERVER_STATE: ExplorerState = {
  booted: false,
  activeMap: DEFAULT_MAP,
  data: null,
  loading: true,
  error: null,
  filter: EMPTY_FILTER,
  progress: new Set(),
  focusRequest: null,
};

let state: ExplorerState = SERVER_STATE;
const listeners = new Set<() => void>();

function setState(patch: Partial<ExplorerState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export function subscribeExplorer(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getExplorerSnapshot(): ExplorerState {
  return state;
}

export function getExplorerServerSnapshot(): ExplorerState {
  return SERVER_STATE;
}

/* ------------------------------------------------------------------ */
/* 内部：数据加载 + 初始化                                              */
/* ------------------------------------------------------------------ */

const cache = new Map<MapKey, MapData>();
let loadSeq = 0;
let bootedOnce = false;
let focusSeq = 0;
let initPending: {
  mode: "default" | "show";
  showKey?: string;
  markerId?: string;
} | null = null;

function defaultFilter(data: MapData | null): MapFilter {
  if (!data) {
    return {
      catOn: new Set(),
      subOff: new Set(),
      search: "",
      showCompleted: true,
      showRegions: true,
    };
  }
  return {
    catOn: new Set(
      data.categories.filter((c) => c.defaultOn).map((c) => c.name),
    ),
    subOff: new Set(),
    search: "",
    showCompleted: true,
    showRegions: true,
  };
}

function ensureMarkerVisible(filter: MapFilter, m: MapMarker): MapFilter {
  if (filter.search.trim()) return filter;
  const key = `${m.c}/${m.s}`;
  if (filter.catOn.has(m.c) && !filter.subOff.has(key)) return filter;
  const catOn = new Set(filter.catOn);
  catOn.add(m.c);
  const subOff = new Set(filter.subOff);
  subOff.delete(key);
  return { ...filter, catOn, subOff };
}

function syncUrl(patch: { map?: MapKey; clearShow?: boolean; clearMarker?: boolean; marker?: string }) {
  try {
    const url = new URL(window.location.href);
    if (patch.map) url.searchParams.set("map", patch.map);
    if (patch.clearShow) url.searchParams.delete("show");
    if (patch.clearMarker) url.searchParams.delete("marker");
    if (patch.marker) url.searchParams.set("marker", patch.marker);
    window.history.replaceState({}, "", url);
  } catch {
    /* ignore */
  }
}

async function loadMap(key: MapKey) {
  const seq = ++loadSeq;
  const cached = cache.get(key);
  if (cached) {
    finishLoad(key, cached, seq);
    return;
  }
  setState({ loading: true, error: null, data: null });
  try {
    const res = await fetch(`/maps/data/${key}.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as MapData;
    cache.set(key, data);
    if (seq !== loadSeq || state.activeMap !== key) return;
    finishLoad(key, data, seq);
  } catch {
    if (seq !== loadSeq || state.activeMap !== key) return;
    setState({
      loading: false,
      data: null,
      error: "地图数据加载失败，请检查网络后重试。",
    });
  }
}

function applyInit(
  data: MapData,
  init: NonNullable<typeof initPending>,
): { filter: MapFilter; focusRequest: FocusRequest | null } {
  let filter = defaultFilter(data);
  let focusRequest: FocusRequest | null = null;

  if (init.mode === "show" && init.showKey) {
    const cat = data.categories.find((c) =>
      c.subtypes.some((st) => st.key === init.showKey),
    );
    if (cat) {
      filter = {
        ...filter,
        catOn: new Set([cat.name]),
        subOff: new Set(
          cat.subtypes
            .filter((st) => st.key !== init.showKey)
            .map((st) => `${cat.name}/${st.key}`),
        ),
      };
    }
  }
  if (init.markerId) {
    const m = data.markers.find((x) => x.id === init.markerId);
    if (m) {
      filter = ensureMarkerVisible(filter, m);
      focusRequest = { id: m.id, seq: ++focusSeq };
    }
  }
  return { filter, focusRequest };
}

function finishLoad(key: MapKey, data: MapData, seq: number) {
  if (seq !== loadSeq || state.activeMap !== key) return;
  const init = initPending;
  initPending = null;
  const { filter, focusRequest } = init
    ? applyInit(data, init)
    : { filter: defaultFilter(data), focusRequest: null };
  setState({ loading: false, error: null, data, filter, focusRequest });
}

/** 客户端挂载后调用：读 URL 深链 + 进度，加载当前地图（重复挂载时按 URL 同步） */
export function bootExplorer(): void {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  const mapParam = params.get("map");
  const show = params.get("show");
  const marker = params.get("marker");
  const mapKey: MapKey =
    mapParam && mapParam in MAP_META ? (mapParam as MapKey) : DEFAULT_MAP;
  const init: NonNullable<typeof initPending> = {
    mode: show ? "show" : "default",
    showKey: show ?? undefined,
    markerId: marker ?? undefined,
  };
  // 已加载过同一张图：无深链参数则保留现状（筛选/进度）；带深链则原地重放筛选
  if (bootedOnce && state.activeMap === mapKey && state.data) {
    if (show || marker) {
      setState(applyInit(state.data, init));
    }
    return;
  }
  bootedOnce = true;
  initPending = init;
  const progress = progressSetFor(getProgressSnapshot(), mapKey);
  setState({ booted: true, activeMap: mapKey, progress });
  void loadMap(mapKey);
}

/* ------------------------------------------------------------------ */
/* 动作（事件处理器调用）                                               */
/* ------------------------------------------------------------------ */

export function selectMap(key: MapKey): void {
  if (!MAP_META[key] || key === state.activeMap) return;
  initPending = { mode: "default" };
  const progress = progressSetFor(getProgressSnapshot(), key);
  setState({
    activeMap: key,
    data: null,
    loading: true,
    error: null,
    filter: defaultFilter(null),
    focusRequest: null,
    progress,
  });
  syncUrl({ map: key, clearShow: true, clearMarker: true });
  void loadMap(key);
}

export function retryLoad(): void {
  void loadMap(state.activeMap);
}

export function setSearch(search: string): void {
  setState({ filter: { ...state.filter, search } });
}

export function toggleCategory(name: string): void {
  const catOn = new Set(state.filter.catOn);
  if (catOn.has(name)) catOn.delete(name);
  else catOn.add(name);
  setState({ filter: { ...state.filter, catOn } });
}

export function toggleSubtype(cat: string, key: string): void {
  const k = `${cat}/${key}`;
  const subOff = new Set(state.filter.subOff);
  if (subOff.has(k)) subOff.delete(k);
  else subOff.add(k);
  setState({ filter: { ...state.filter, subOff } });
}

export function toggleShowCompleted(): void {
  setState({
    filter: { ...state.filter, showCompleted: !state.filter.showCompleted },
  });
}

export function toggleShowRegions(): void {
  setState({
    filter: { ...state.filter, showRegions: !state.filter.showRegions },
  });
}

export function resetFilter(): void {
  setState({ filter: defaultFilter(state.data) });
}

export function focusMarker(id: string): void {
  const m = state.data?.markers.find((x) => x.id === id);
  if (!m) return;
  const filter = ensureMarkerVisible(state.filter, m);
  setState({
    filter,
    focusRequest: { id: m.id, seq: ++focusSeq },
  });
  syncUrl({ marker: m.id });
}

export function toggleComplete(id: string): void {
  const map = state.activeMap;
  toggleProgress(map, id);
  setState({ progress: progressSetFor(getProgressSnapshot(), map) });
}

export function clearMapProgress(): void {
  const map = state.activeMap;
  clearStoredProgress(map);
  setState({ progress: progressSetFor(getProgressSnapshot(), map) });
}

/* ------------------------------------------------------------------ */
/* 派生统计（组件侧 useMemo 用，纯函数）                                 */
/* ------------------------------------------------------------------ */

export interface MapStats {
  byCat: Record<string, number>;
  bySub: Record<string, number>;
  completable: number;
  completableKeys: Set<string>;
}

export function computeStats(data: MapData | null): MapStats | null {
  if (!data) return null;
  const byCat: Record<string, number> = {};
  const bySub: Record<string, number> = {};
  const completableKeys = new Set<string>();
  for (const cat of data.categories) {
    for (const st of cat.subtypes) {
      if (isCompletable(st)) completableKeys.add(`${cat.name}/${st.key}`);
    }
  }
  let completable = 0;
  for (const m of data.markers) {
    byCat[m.c] = (byCat[m.c] ?? 0) + 1;
    const k = `${m.c}/${m.s}`;
    bySub[k] = (bySub[k] ?? 0) + 1;
    if (completableKeys.has(k)) completable++;
  }
  return { byCat, bySub, completable, completableKeys };
}
