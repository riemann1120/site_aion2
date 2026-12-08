"use client";

import { useEffect, useRef } from "react";

/**
 * 横滑容器右缘金色渐隐提示。
 * 用法：置于 relative 包裹层内、`.overflow-x-auto` 容器之后（兄弟节点）。
 * 行为：右侧仍有可滑内容且存在溢出 → 显示；滑到尽头或无溢出 → 隐去。
 */
export function ScrollFade() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fade = ref.current;
    const scroller = fade?.parentElement?.querySelector<HTMLElement>(
      ".overflow-x-auto",
    );
    if (!fade || !scroller) return;

    const update = () => {
      const overflowed = scroller.scrollWidth > scroller.clientWidth + 4;
      const more =
        scroller.scrollWidth - scroller.clientWidth - scroller.scrollLeft > 8;
      fade.style.opacity = overflowed && more ? "1" : "0";
    };

    update();
    scroller.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-gold/25 via-gold/8 to-transparent opacity-0 transition-opacity duration-300 motion-reduce:transition-none"
    />
  );
}