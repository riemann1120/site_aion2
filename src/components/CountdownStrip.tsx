"use client";

import { useEffect, useState } from "react";
import { Icon } from "./icons";

/** 游戏事件倒计时条（台服首页口径：庆典 / 裂隙 / 每日重置） */

type EventDef = {
  name: string;
  offsetSec: number;
  icon: "bolt" | "fortress" | "clock";
  tone: string;
};

const events: EventDef[] = [
  { name: "时空裂隙", offsetSec: 5 * 3600 + 41 * 60 + 23, icon: "bolt", tone: "text-azure" },
  { name: "世界首领 · Watcher Kaira", offsetSec: 2 * 3600 + 11 * 60, icon: "fortress", tone: "text-ember" },
  { name: "每日重置", offsetSec: 8 * 3600 + 42 * 60 + 23, icon: "clock", tone: "text-gold-soft" },
];

function fmt(total: number) {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(h)}:${p(m)}:${p(s)}`;
}

export function CountdownStrip() {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const base = Date.now();
    const t = setInterval(
      () => setElapsed(Math.floor((Date.now() - base) / 1000)),
      1000,
    );
    return () => clearInterval(t);
  }, []);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 md:px-6">
      <div
        data-rise
        className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2 rounded-full border border-line bg-surface/50 px-6 py-2.5"
      >
        {events.map((e) => {
          const left = Math.max(0, e.offsetSec - elapsed);
          return (
            <span key={e.name} className="flex items-center gap-2 text-xs">
              <Icon name={e.icon} className={`h-3.5 w-3.5 ${e.tone}`} />
              <span className="text-ink-dim">{e.name}</span>
              <span className="font-mono text-[13px] tabular-nums text-ink">
                {fmt(left)}
              </span>
            </span>
          );
        })}
        <span className="hidden text-[10px] uppercase tracking-[0.2em] text-ink-faint md:block">
          北京时间 GMT+8
        </span>
      </div>
    </div>
  );
}
