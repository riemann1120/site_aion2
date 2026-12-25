/**
 * 地图进度存储（localStorage，单 key）
 *
 * key：`aion2-maps-progress-v1`
 * 值：`{ [mapKey]: string[] }`（已勾选的 marker id 数组）
 *
 * 用外部 store + useSyncExternalStore 消费：服务端快照恒为空对象，
 * 客户端首帧读 localStorage，避免 hydration mismatch 与 effect 内 setState。
 */

export type ProgressMap = Record<string, string[]>;

const STORAGE_KEY = "aion2-maps-progress-v1";
const EMPTY: ProgressMap = {};

let loaded = false;
let snapshot: ProgressMap = EMPTY;
const listeners = new Set<() => void>();

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
    const clean: ProgressMap = {};
    for (const [map, ids] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(ids)) {
        clean[map] = ids.filter((x): x is string => typeof x === "string");
      }
    }
    snapshot = clean;
  } catch {
    /* 隐私模式 / 坏数据：忽略，进度本次会话从空开始 */
  }
}

function emit() {
  for (const l of listeners) l();
}

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    /* ignore */
  }
}

export function subscribeProgress(listener: () => void): () => void {
  ensureLoaded();
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    loaded = false;
    ensureLoaded();
    emit();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function getProgressSnapshot(): ProgressMap {
  ensureLoaded();
  return snapshot;
}

export function getProgressServerSnapshot(): ProgressMap {
  return EMPTY;
}

export function toggleProgress(map: string, id: string): void {
  ensureLoaded();
  const current = snapshot[map] ?? [];
  const next = current.includes(id)
    ? current.filter((x) => x !== id)
    : [...current, id];
  snapshot = { ...snapshot, [map]: next };
  persist();
  emit();
}

export function clearProgress(map: string): void {
  ensureLoaded();
  if (!(map in snapshot)) return;
  const next: ProgressMap = { ...snapshot };
  delete next[map];
  snapshot = next;
  persist();
  emit();
}

/** 某地图已勾选的 id 集合（派生用） */
export function progressSetFor(progress: ProgressMap, map: string): Set<string> {
  return new Set(progress[map] ?? []);
}
