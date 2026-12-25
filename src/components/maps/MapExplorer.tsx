"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { GoldDiamond, Icon } from "@/components/icons";
import type { MapKey } from "@/data/maps/types";
import {
  FACTIONS,
  MAP_META,
  categoryLabel,
  mapManifest,
  regionKeyToName,
  subtypeLabel,
} from "@/data/maps/meta";
import { MapCanvas } from "./MapCanvas";
import { MapLegend } from "./MapLegend";
import { MapSelector } from "./MapSelector";
import { MapSidebar, type SearchEntry } from "./MapSidebar";
import {
  bootExplorer,
  clearMapProgress,
  computeStats,
  focusMarker,
  getExplorerServerSnapshot,
  getExplorerSnapshot,
  resetFilter,
  retryLoad,
  selectMap,
  setSearch,
  subscribeExplorer,
  toggleCategory,
  toggleComplete,
  toggleShowCompleted,
  toggleShowRegions,
  toggleSubtype,
} from "./explorer-store";

export function MapExplorer() {
  const state = useSyncExternalStore(
    subscribeExplorer,
    getExplorerSnapshot,
    getExplorerServerSnapshot,
  );
  const { activeMap, data, loading, error, filter, progress, focusRequest } =
    state;

  useEffect(() => {
    bootExplorer();
  }, []);

  const stats = useMemo(() => computeStats(data), [data]);

  const searchIndex = useMemo<SearchEntry[]>(() => {
    if (!data) return [];
    const labelMap = new Map<string, string>();
    for (const cat of data.categories) {
      for (const st of cat.subtypes) {
        labelMap.set(`${cat.name}/${st.key}`, subtypeLabel(st));
      }
    }
    return data.markers.map((m) => {
      const region = m.r ? regionKeyToName(m.r) : "";
      const drops = m.k ? (data.drops[m.k] ?? []).join(" ") : "";
      const hay =
        `${m.n} ${m.nameZh ?? ""} ${region} ${
          labelMap.get(`${m.c}/${m.s}`) ?? m.s
        } ${categoryLabel(m.c)} ${drops}`.toLowerCase();
      return { m, hay };
    });
  }, [data]);

  const matchIds = useMemo(() => {
    const q = filter.search.trim().toLowerCase();
    if (!q || !data) return null;
    const set = new Set<string>();
    for (const entry of searchIndex) {
      if (entry.hay.includes(q)) set.add(entry.m.id);
    }
    return set;
  }, [filter.search, searchIndex, data]);

  const meta = MAP_META[activeMap];
  const faction = FACTIONS[meta.faction];
  const doneCount = progress.size;
  const cubeTotal = mapManifest.totals.hiddenCubes;
  const visibleTotal = data
    ? matchIds
      ? matchIds.size
      : visibleCount(filter, data, progress)
    : 0;

  const sidebarProps = {
    data,
    filter,
    stats,
    doneCount,
    matchCount: matchIds ? matchIds.size : null,
    searchIndex,
    onSearch: setSearch,
    onToggleCat: toggleCategory,
    onToggleSub: toggleSubtype,
    onToggleShowCompleted: toggleShowCompleted,
    onToggleShowRegions: toggleShowRegions,
    onReset: resetFilter,
    onClearProgress: clearMapProgress,
    onPickMarker: focusMarker,
  };

  return (
    <div className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-6 md:px-6">
      {/* 标题区 */}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <span className="h-px w-10 bg-gradient-to-r from-transparent to-gold/60" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.4em] text-gold-soft/80">
              Atlas · 地图
            </span>
            <GoldDiamond className="h-1.5 w-1.5" />
          </div>
          <h1 className="mt-3 text-h2 tracking-wide text-ink">
            亚特雷亚地图
          </h1>
          <p className="mt-2 max-w-2xl text-sm font-light leading-relaxed text-ink-dim">
            探索亚特雷亚的每一个角落——天族、魔族与深渊。查找隐藏方块、巨石材料、传送点与采集点，按类型筛选，并追踪你的收集进度。
          </p>
          <p className="mt-2 max-w-3xl text-[11px] leading-relaxed text-ink-faint">
            {mapManifest.dataNote} 数据提取于 {mapManifest.extractedAt}。
          </p>
        </div>
        <Link
          href="/maps/hidden-cubes"
          className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gold/40 px-4 py-2 text-xs font-medium text-gold-soft transition-colors hover:border-gold/70 hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
        >
          <Icon name="box" className="h-3.5 w-3.5" />
          隐藏方块位置（{cubeTotal}）
          <span className="transition-transform group-hover:translate-x-0.5">
            →
          </span>
        </Link>
      </div>

      {/* 地图选择器 */}
      <div className="mt-5">
        <MapSelector
          active={activeMap}
          onSelect={(key: MapKey) => selectMap(key)}
        />
      </div>

      {/* 主体：侧栏 + 地图 */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start">
        <aside className="hidden rounded-xl border border-line bg-surface p-3.5 lg:sticky lg:top-24 lg:block lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
          <MapSidebar {...sidebarProps} />
        </aside>

        <div className="flex min-w-0 flex-col gap-3">
          {/* 当前地图信息条 */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span
                className={`text-[11px] font-semibold uppercase tracking-[0.2em] ${faction.text}`}
              >
                <span aria-hidden>{faction.glyph}</span> {faction.label}
              </span>
              <span className="truncate font-medium text-ink">
                {meta.label}
              </span>
              {meta.krTw && (
                <span className="rounded-sm border border-line px-1 py-px font-mono text-[9px] uppercase leading-none text-ink-faint">
                  KR/TW
                </span>
              )}
            </div>
            {data && (
              <span className="font-mono text-[11px] text-ink-faint">
                {data.markers.length.toLocaleString()} 个标记
                {data.markers.length > 0 && (
                  <> · 已显示 {visibleTotal.toLocaleString()}</>
                )}
              </span>
            )}
          </div>

          {/* 地图视口 */}
          <div className="relative h-[62vh] min-h-[420px] overflow-hidden rounded-xl border border-line bg-surface lg:h-[76vh]">
            {data && (
              <MapCanvas
                key={data.map}
                data={data}
                filter={filter}
                progress={progress}
                matchIds={matchIds}
                focusRequest={focusRequest}
                onToggleComplete={toggleComplete}
              />
            )}
            {data && <MapLegend data={data} />}

            {loading && (
              <div className="absolute inset-0 z-[700] flex items-center justify-center bg-[var(--c-scrim)]">
                <span className="map-spinner" aria-label="地图加载中" />
              </div>
            )}

            {error && !loading && (
              <div className="absolute inset-0 z-[700] flex items-center justify-center bg-[var(--c-scrim)] px-6">
                <div className="rounded-xl border border-line bg-surface px-5 py-4 text-center shadow-[0_16px_40px_var(--c-shadow-strong)]">
                  <p className="text-sm text-ink">{error}</p>
                  <button
                    type="button"
                    onClick={retryLoad}
                    className="mt-3 rounded-full border border-gold/40 px-4 py-1.5 text-xs text-gold-soft transition-colors hover:border-gold/70 hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
                  >
                    重试
                  </button>
                </div>
              </div>
            )}

            {data && data.markers.length === 0 && !loading && (
              <div className="pointer-events-none absolute left-1/2 top-3 z-[660] -translate-x-1/2 rounded-full border border-line bg-surface/90 px-3.5 py-1.5 text-xs text-ink-dim shadow-[0_8px_24px_var(--c-shadow)] backdrop-blur">
                该地图暂无标记数据，可浏览地图瓦片
              </div>
            )}
          </div>

          {/* 移动端筛选面板 */}
          <details className="group rounded-xl border border-line bg-surface lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-3 text-sm text-ink [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <Icon name="layers" className="h-4 w-4 text-gold-soft/80" />
                筛选与进度
              </span>
              <Icon
                name="chevron"
                className="h-4 w-4 text-ink-faint transition-transform group-open:rotate-180"
              />
            </summary>
            <div className="border-t border-line px-3.5 py-3.5">
              <MapSidebar {...sidebarProps} />
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}

/** 当前筛选下可见标记数（无搜索时按分类/子类开关与「显示已完成」统计） */
function visibleCount(
  filter: {
    catOn: Set<string>;
    subOff: Set<string>;
    showCompleted: boolean;
  },
  data: {
    markers: { id: string; c: string; s: string }[];
  },
  progress: Set<string>,
): number {
  let n = 0;
  for (const m of data.markers) {
    if (!filter.catOn.has(m.c)) continue;
    if (filter.subOff.has(`${m.c}/${m.s}`)) continue;
    if (!filter.showCompleted && progress.has(m.id)) continue;
    n++;
  }
  return n;
}
