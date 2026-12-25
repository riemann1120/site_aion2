"use client";

import type { MapKey } from "@/data/maps/types";
import { FACTIONS, MAP_LIST } from "@/data/maps/meta";

const FACTION_ORDER = ["light", "dark", "abyss"] as const;

const focus =
  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";

export function MapSelector({
  active,
  onSelect,
}: {
  active: MapKey;
  onSelect: (key: MapKey) => void;
}) {
  return (
    <section
      aria-label="选择地图"
      className="rounded-xl border border-line bg-surface px-3 py-3 md:px-4 md:py-3.5"
    >
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.28em] text-ink-faint">
          世界 · World
        </span>
        <span className="font-mono text-[11px] text-ink-faint">
          8 张地图 / 3 阵营
        </span>
      </div>
      <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:gap-x-6 md:gap-y-2">
        {FACTION_ORDER.map((faction) => {
          const meta = FACTIONS[faction];
          const maps = MAP_LIST.filter((m) => m.faction === faction);
          return (
            <div key={faction} className="flex flex-wrap items-center gap-1.5">
              <span
                className={`mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.2em] ${meta.text}`}
              >
                <span aria-hidden>{meta.glyph}</span>
                {meta.label}
              </span>
              {maps.map((m) => {
                const isActive = m.key === active;
                return (
                  <button
                    key={m.key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSelect(m.key)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${focus} ${
                      isActive
                        ? "border-gold bg-gold text-on-gold"
                        : "border-line bg-surface-2/60 text-ink-dim hover:border-gold/40 hover:text-ink"
                    }`}
                  >
                    {m.label}
                    {m.krTw && (
                      <span
                        className={`rounded-sm border px-1 py-px font-mono text-[9px] uppercase leading-none tracking-wider ${
                          isActive
                            ? "border-on-gold/40 text-on-gold"
                            : "border-line text-ink-faint"
                        }`}
                      >
                        KR/TW
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}
