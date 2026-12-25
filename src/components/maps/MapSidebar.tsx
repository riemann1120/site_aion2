"use client";

import { useMemo, useState } from "react";
import type { MapCategory, MapData, MapMarker, MapSubtype } from "@/data/maps/types";
import {
  CATEGORY_DOT,
  categoryLabel,
  regionKeyToName,
  subtypeLabel,
} from "@/data/maps/meta";
import type { MapFilter, MapStats } from "./explorer-store";
import { Icon } from "@/components/icons";

const focus =
  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";

export interface SearchEntry {
  m: MapMarker;
  hay: string;
}

interface MapSidebarProps {
  data: MapData | null;
  filter: MapFilter;
  stats: MapStats | null;
  doneCount: number;
  matchCount: number | null;
  searchIndex: SearchEntry[];
  onSearch: (q: string) => void;
  onToggleCat: (name: string) => void;
  onToggleSub: (cat: string, key: string) => void;
  onToggleShowCompleted: () => void;
  onToggleShowRegions: () => void;
  onReset: () => void;
  onClearProgress: () => void;
  onPickMarker: (id: string) => void;
}

export function MapSidebar({
  data,
  filter,
  stats,
  doneCount,
  matchCount,
  searchIndex,
  onSearch,
  onToggleCat,
  onToggleSub,
  onToggleShowCompleted,
  onToggleShowRegions,
  onReset,
  onClearProgress,
  onPickMarker,
}: MapSidebarProps) {
  const [showSuggest, setShowSuggest] = useState(false);
  const [userExpanded, setUserExpanded] = useState<Record<string, boolean>>({});

  const subtypeByKey = useMemo(() => {
    const map = new Map<string, MapSubtype>();
    if (data) {
      for (const cat of data.categories) {
        for (const st of cat.subtypes) map.set(`${cat.name}/${st.key}`, st);
      }
    }
    return map;
  }, [data]);

  const q = filter.search.trim().toLowerCase();
  const suggestions = useMemo(() => {
    if (!q) return [];
    const out: MapMarker[] = [];
    for (const entry of searchIndex) {
      if (entry.hay.includes(q)) {
        out.push(entry.m);
        if (out.length >= 8) break;
      }
    }
    return out;
  }, [q, searchIndex]);

  const completable = stats?.completable ?? 0;
  const done = Math.min(doneCount, completable);
  const pct = completable > 0 ? Math.round((done / completable) * 100) : 0;

  const labelOf = (m: MapMarker) => {
    const st = subtypeByKey.get(`${m.c}/${m.s}`);
    return st ? subtypeLabel(st) : m.s;
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 搜索 */}
      <div className="relative">
        <div className="relative">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint"
          />
          <input
            type="search"
            value={filter.search}
            onChange={(e) => onSearch(e.target.value)}
            onFocus={() => setShowSuggest(true)}
            onBlur={() => setShowSuggest(false)}
            placeholder="搜索名称、区域或材料…"
            aria-label="搜索标记"
            className="w-full rounded-lg border border-line bg-surface-2 py-2 pl-8 pr-8 text-sm text-ink placeholder:text-ink-faint focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40 [&::-webkit-search-cancel-button]:hidden"
          />
          {filter.search && (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={() => onSearch("")}
              className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-faint transition-colors hover:text-ink ${focus}`}
            >
              <Icon name="close" className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {q && showSuggest && (
          <div className="absolute left-0 right-0 top-full z-30 mt-1 rounded-lg border border-line bg-surface-2 p-1 shadow-[0_16px_40px_var(--c-shadow-strong)]">
            {suggestions.length === 0 ? (
              <p className="px-2 py-2 text-xs text-ink-faint">无匹配标记</p>
            ) : (
              <>
                {suggestions.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onPickMarker(m.id);
                      setShowSuggest(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-ink-dim transition-colors hover:bg-surface hover:text-ink ${focus}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        CATEGORY_DOT[m.c] ?? "bg-ink-faint"
                      }`}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {m.nameZh ?? m.n}
                    </span>
                    <span className="shrink-0 text-[10px] text-ink-faint">
                      {m.r ? regionKeyToName(m.r) : labelOf(m)}
                    </span>
                  </button>
                ))}
                {matchCount !== null && matchCount > suggestions.length && (
                  <p className="px-2 pb-1 pt-1.5 text-[10px] text-ink-faint">
                    共 {matchCount} 个匹配，地图显示全部
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* 开关 */}
      <div className="flex flex-col gap-2">
        <Toggle
          on={filter.showCompleted}
          label="显示已完成"
          onClick={onToggleShowCompleted}
        />
        {data && data.regions.length > 0 && (
          <Toggle
            on={filter.showRegions}
            label="区域边界"
            onClick={onToggleShowRegions}
          />
        )}
      </div>

      {/* 收集进度 */}
      {stats && completable > 0 && (
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-ink-faint">
              收集进度
            </span>
            <span className="font-mono text-xs text-ink-dim">
              {done} / {completable}
            </span>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-surface-2"
            role="progressbar"
            aria-label="收集进度"
            aria-valuemin={0}
            aria-valuemax={completable}
            aria-valuenow={done}
          >
            <div
              className="h-full rounded-full bg-gold transition-[width] duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          {doneCount > 0 && (
            <button
              type="button"
              onClick={onClearProgress}
              className={`mt-1.5 text-[11px] text-ink-faint underline decoration-dotted underline-offset-2 transition-colors hover:text-ink-dim ${focus}`}
            >
              清除记录
            </button>
          )}
        </div>
      )}

      {/* 分类树 */}
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-[0.24em] text-ink-faint">
            标记 · Markers
          </span>
          <button
            type="button"
            onClick={onReset}
            className={`rounded-sm text-[11px] text-gold-soft/80 transition-colors hover:text-gold-soft ${focus}`}
          >
            重置
          </button>
        </div>
        {!data ? (
          <p className="py-2 text-xs text-ink-faint">加载中…</p>
        ) : (
          <ul className="space-y-0.5">
            {data.categories.map((cat) => (
              <CategoryRow
                key={cat.name}
                cat={cat}
                on={filter.catOn.has(cat.name)}
                subOff={filter.subOff}
                stats={stats}
                expanded={
                  userExpanded[cat.name] ??
                  (cat.subtypes.length > 1 && cat.subtypes.length <= 5)
                }
                onToggleExpand={() =>
                  setUserExpanded((prev) => ({
                    ...prev,
                    [cat.name]: !(
                      prev[cat.name] ??
                      (cat.subtypes.length > 1 && cat.subtypes.length <= 5)
                    ),
                  }))
                }
                onToggleCat={onToggleCat}
                onToggleSub={onToggleSub}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Toggle({
  on,
  label,
  onClick,
}: {
  on: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className={`flex items-center gap-2.5 self-start rounded-sm text-sm text-ink-dim transition-colors hover:text-ink ${focus}`}
    >
      <span
        className={`flex h-4 w-4 items-center justify-center rounded border transition-colors ${
          on ? "border-gold bg-gold text-on-gold" : "border-line bg-surface-2"
        }`}
      >
        {on && <Icon name="check" className="h-3 w-3" />}
      </span>
      {label}
    </button>
  );
}

function CategoryRow({
  cat,
  on,
  subOff,
  stats,
  expanded,
  onToggleExpand,
  onToggleCat,
  onToggleSub,
}: {
  cat: MapCategory;
  on: boolean;
  subOff: Set<string>;
  stats: MapStats | null;
  expanded: boolean;
  onToggleExpand: () => void;
  onToggleCat: (name: string) => void;
  onToggleSub: (cat: string, key: string) => void;
}) {
  const total = stats?.byCat[cat.name] ?? 0;
  const hasChildren = cat.subtypes.length > 1;
  return (
    <li>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-pressed={on}
          onClick={() => onToggleCat(cat.name)}
          className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-surface-2 ${focus}`}
        >
          <span
            className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition-colors ${
              on ? "border-gold bg-gold text-on-gold" : "border-line bg-surface-2"
            }`}
          >
            {on && <Icon name="check" className="h-2.5 w-2.5" />}
          </span>
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              CATEGORY_DOT[cat.name] ?? "bg-ink-faint"
            }`}
          />
          <span
            className={`min-w-0 flex-1 truncate ${
              on ? "text-ink" : "text-ink-dim"
            }`}
          >
            {categoryLabel(cat.name)}
          </span>
          <span className="shrink-0 font-mono text-[11px] text-ink-faint">
            {total}
          </span>
        </button>
        {hasChildren && (
          <button
            type="button"
            aria-label={expanded ? "收起子类" : "展开子类"}
            aria-expanded={expanded}
            onClick={onToggleExpand}
            className={`rounded-md p-1 text-ink-faint transition-colors hover:bg-surface-2 hover:text-ink ${focus}`}
          >
            <Icon
              name="chevron"
              className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}
            />
          </button>
        )}
      </div>
      {hasChildren && expanded && (
        <ul className="ml-4 mt-0.5 space-y-0.5 border-l border-line pl-2">
          {cat.subtypes.map((st) => {
            const k = `${cat.name}/${st.key}`;
            const subOn = !subOff.has(k);
            const count = stats?.bySub[k] ?? 0;
            return (
              <li key={st.key}>
                <button
                  type="button"
                  disabled={!on}
                  aria-pressed={subOn}
                  onClick={() => onToggleSub(cat.name, st.key)}
                  className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[11px] transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 ${focus}`}
                >
                  <span
                    className={`h-3 w-3 shrink-0 rounded-sm border transition-colors ${
                      subOn
                        ? "border-gold/70 bg-gold/70"
                        : "border-line bg-transparent"
                    }`}
                  />
                  {st.icon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/maps/icons/${st.icon}`}
                      alt=""
                      width={16}
                      height={16}
                      loading="lazy"
                      className="h-4 w-4 shrink-0 object-contain"
                    />
                  ) : (
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        CATEGORY_DOT[cat.name] ?? "bg-ink-faint"
                      }`}
                    />
                  )}
                  <span
                    className={`min-w-0 flex-1 truncate ${
                      subOn ? "text-ink-dim" : "text-ink-faint line-through"
                    }`}
                  >
                    {subtypeLabel(st)}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-ink-faint">
                    {count}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}
