"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "../icons";

/**
 * 活动页通用弹窗（活动说明 / 新闻正文）。
 * - 移动端底部抽屉（圆角仅上沿），桌面居中卡片；
 * - ESC / 遮罩 / 关闭按钮关闭；打开时锁 body 滚动并把焦点移到关闭按钮；
 * - 条件挂载（调用方仅在需要时渲染），不做关闭动画。
 */
export function EventDialog({
  onClose,
  label,
  children,
}: {
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4"
    >
      {/* 遮罩 */}
      <button
        type="button"
        aria-label="关闭"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[var(--c-overlay)] backdrop-blur-sm"
      />
      {/* 面板 */}
      <div className="relative z-10 max-h-[86vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-line bg-surface p-6 shadow-[0_24px_60px_var(--c-shadow-strong)] sm:rounded-2xl sm:p-7">
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="关闭"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-line text-ink-dim transition-colors hover:border-gold/40 hover:text-ink focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
        >
          <Icon name="close" className="h-4 w-4" />
        </button>
        {children}
      </div>
    </div>
  );
}
