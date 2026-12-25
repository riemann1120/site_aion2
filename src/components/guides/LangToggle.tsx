"use client";

import { useSyncExternalStore } from "react";
import {
  getLangServerSnapshot,
  getLangSnapshot,
  setLang,
  subscribeLang,
} from "./lang-store";

const btnBase =
  "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";

/** 语言切换（中文默认 / EN 原文）：即时切换攻略模块的索引与正文 */
export function LangToggle() {
  const lang = useSyncExternalStore(
    subscribeLang,
    getLangSnapshot,
    getLangServerSnapshot,
  );
  return (
    <div
      role="group"
      aria-label="内容语言 / Content language"
      className="inline-flex shrink-0 items-center rounded-full border border-line bg-surface p-0.5"
    >
      <button
        type="button"
        onClick={() => setLang("zh")}
        aria-pressed={lang === "zh"}
        className={`${btnBase} ${
          lang === "zh"
            ? "bg-gold text-on-gold"
            : "text-ink-dim hover:text-ink"
        }`}
      >
        中文
      </button>
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        className={`${btnBase} ${
          lang === "en"
            ? "bg-gold text-on-gold"
            : "text-ink-dim hover:text-ink"
        }`}
      >
        EN
      </button>
    </div>
  );
}
