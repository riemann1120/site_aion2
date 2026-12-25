"use client";

import { useState } from "react";
import type { MapData } from "@/data/maps/types";
import {
  CATEGORY_PIN_VAR,
  CREATURE_FAMILIES,
  categoryLabel,
} from "@/data/maps/meta";
import { Icon } from "@/components/icons";

/**
 * 图例（浮在地图画布左下角）。
 * 面板恒深底（用 --c-map-bg 系列固定令牌），因为画布本身两主题都是深色。
 */
export function MapLegend({ data }: { data: MapData | null }) {
  // 图例只在数据加载后（客户端）挂载，可安全按视口决定初始折叠：
  // 窄屏默认收起，避免浮层遮住地图主体；≥sm 展开。
  const [open, setOpen] = useState<boolean>(() =>
    typeof window === "undefined"
      ? true
      : window.matchMedia("(min-width: 640px)").matches,
  );
  if (!data) return null;
  return (
    <div className="map-legend absolute bottom-3 left-3 z-[650] w-[210px] max-w-[calc(100%-24px)] rounded-xl px-3 py-2.5 text-[11px]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
      >
        <span className="map-legend-title text-[10px] font-semibold uppercase tracking-[0.24em]">
          图例 · Legend
        </span>
        <Icon
          name="chevron"
          className={`h-3.5 w-3.5 transition-transform ${open ? "" : "-rotate-90"}`}
        />
      </button>
      {open && (
        <div className="mt-2.5 space-y-2.5">
          <div>
            <p className="map-legend-label">生物族群</p>
            <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1">
              {CREATURE_FAMILIES.map((f) => (
                <span key={f.key} className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: f.color }}
                  />
                  {f.label}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="map-legend-label">品阶</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: "var(--c-map-pin-location)" }}
                />
                命名
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: "var(--c-map-pin-collection)" }}
                />
                精英
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: "var(--c-map-pin-npc)" }}
                />
                普通
              </span>
            </div>
            <p className="map-legend-note mt-1.5">
              命名、精英与关键 NPC 显示立绘
            </p>
          </div>
          <div>
            <p className="map-legend-label">标记</p>
            <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1">
              {data.categories.map((c) => (
                <span key={c.name} className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        CATEGORY_PIN_VAR[c.name] ?? "var(--c-map-pin-location)",
                    }}
                  />
                  {categoryLabel(c.name)}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
