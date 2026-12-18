"use client";

import { useSyncExternalStore } from "react";

/**
 * 主题切换（第四十二轮 · 浅色方案）
 *
 * 机制：
 * - 主题 = <html data-theme="light|dark">；深色是默认（不写 data-theme 即深色）。
 * - 持久化 = localStorage["aion2-theme"]（"light" | "dark"）。
 * - **首屏无闪烁**：在 hydration 之前用一个阻塞式内联脚本（插入到 <head>）
 *   读 localStorage 并立刻给 <html> 设好 data-theme + color-scheme；
 *   本组件（客户端）只负责切换动作。
 *
 * ⚠️ 为什么不能像 AnimFlag 那样「hydration 后再设属性」：
 *   AnimFlag 加的是 .js 类，只影响「内容是否可见」，晚一帧无感；
 *   而 data-theme 决定**首帧的颜色**，晚一帧 = 用户看到一次深色闪回浅色。
 *   所以必须用 <head> 内联脚本（见 layout.tsx）。
 *
 * 状态读取用 useSyncExternalStore（外部 store = <html data-theme>）：
 *   - 服务端快照恒为 "dark"（与服务端 HTML 一致，避免 hydration mismatch）；
 *   - 客户端快照读真实属性（此时 <head> 内联脚本已设好）；
 *   - 不产生「effect 里 setState」的级联渲染，也天然同步多实例。
 *
 * 无 JS 兜底：脚本不执行 → 深色（默认）；按钮可点但无反应（仅装饰）。
 */

const STORAGE_KEY = "aion2-theme";

export type Theme = "light" | "dark";

/** 与 globals.css 的 [data-theme="light"] 保持一致（供 JS 侧判断当前主题） */
export function currentTheme(): Theme {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.getAttribute("data-theme") === "light"
    ? "light"
    : "dark";
}

/** 订阅 <html data-theme> 变化（本组件 toggle + 其他标签页的 storage 事件） */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  window.addEventListener("storage", onChange);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", onChange);
  };
}

function getSnapshot(): Theme {
  return currentTheme();
}

function getServerSnapshot(): Theme {
  return "dark";
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  function toggle() {
    const next: Theme = theme === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* 隐私模式下 localStorage 不可用：忽略，主题在本次会话仍生效 */
    }
  }

  const label = theme === "light" ? "切换到深色" : "切换到浅色";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      data-theme-toggle
      className={`flex h-8 w-8 items-center justify-center rounded-full border border-line text-ink-dim transition-colors hover:border-gold/40 hover:text-gold-soft focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60 ${className}`}
    >
      {theme === "light" ? (
        // 浅色下显示月亮（点它回到深色）
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
          aria-hidden
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
        </svg>
      ) : (
        // 深色下显示太阳（点它到浅色）
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
          aria-hidden
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      )}
    </button>
  );
}
