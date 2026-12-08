"use client";

import { useEffect, useState } from "react";
import { Icon } from "./icons";

/** 游戏事件倒计时条（台服首页口径：庆典 / 裂隙 / 每日重置） */

type EventDef = {
  name: string;
  /** 移动端短名（一行放不下全名时使用） */
  short: string;
  offsetSec: number;
  icon: "bolt" | "fortress" | "clock";
  tone: string;
};

const events: EventDef[] = [
  { name: "时空裂隙", short: "时空裂隙", offsetSec: 5 * 3600 + 41 * 60 + 23, icon: "bolt", tone: "text-azure" },
  { name: "世界首领 · Kaira", short: "世界首领", offsetSec: 2 * 3600 + 11 * 60, icon: "fortress", tone: "text-ember" },
  { name: "每日重置", short: "每日重置", offsetSec: 8 * 3600 + 42 * 60 + 23, icon: "clock", tone: "text-gold-soft" },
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
    <div className="w-full pt-6">
      {/* 移动端：标签在上、倒计时在下的竖排小列（一行三列）；md+ 还原横排全量 */}
      <div
        data-rise
        className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2 border border-line bg-surface/80 py-2.5 md:gap-x-12"
      >
        {events.map((e) => {
          const left = Math.max(0, e.offsetSec - elapsed);
          return (
            <span
              key={e.name}
              className="flex flex-col items-center gap-1 text-sm md:flex-row md:gap-2"
            >
              {/* 图标 + 标签（md:contents 让桌面还原为横排直接子项） */}
              <span className="flex items-center gap-1.5 md:contents">
                <Icon name={e.icon} className={`h-3.5 w-3.5 ${e.tone}`} />
                <span className="text-ink-dim">
                  <span className="max-md:hidden">{e.name}</span>
                  <span className="hidden max-md:inline">{e.short}</span>
                </span>
              </span>
              <span className="font-mono tabular-nums text-ink">
                {fmt(left)}
              </span>
            </span>
          );
        })}
        <span className="hidden text-[12px] uppercase tracking-[0.2em] text-ink-faint md:block">
          北京时间 GMT+8
        </span>
      </div>
    </div>
  );
}
