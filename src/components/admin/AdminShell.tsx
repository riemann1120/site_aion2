"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { logoutAction } from "@/app/actions/login";
import type { AdminMenuGroup, AdminMenuIcon } from "@/lib/admin/menu";

/**
 * 后台壳（客户端组件）— admin_system.md §三。
 * 左：分组菜单（232px，桌面固定 / 移动抽屉）；右：顶栏（面包屑 + 主题 + 用户）+ 功能区。
 * 高亮：沿用公开站 NavPath 的 `aion2:nav-active` 事件（layout 级客户端组件禁用 URL hook）。
 */

function Icon({ name }: { name: AdminMenuIcon }) {
  const common = {
    className: "h-4 w-4 shrink-0 opacity-85",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "events":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 9h18M8 4v16" />
        </svg>
      );
    case "news":
      return (
        <svg {...common}>
          <path d="M4 5h13v14H4zM17 8h3v9a2 2 0 0 1-2 2h-1M7 9h7M7 12h7M7 15h4" />
        </svg>
      );
    case "media":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="M3 17l5-5 3.5 3.5L14 12l7 6" />
        </svg>
      );
    case "review":
      return (
        <svg {...common}>
          <path d="M9 11l2.5 2.5L16 9" />
          <rect x="4" y="4" width="16" height="16" rx="2" />
        </svg>
      );
    case "admins":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3 19c0-3 2.7-5 6-5s6 2 6 5M16 7h5M18.5 4.5v5" />
        </svg>
      );
    case "groups":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="2.6" />
          <circle cx="16.5" cy="9.5" r="2.2" />
          <path d="M3 19c0-2.6 2.2-4.4 5-4.4s5 1.8 5 4.4M13.5 19c0-2 1.5-3.4 3.3-3.4 1.9 0 3.2 1.4 3.2 3.4" />
        </svg>
      );
    case "audit":
      return (
        <svg {...common}>
          <path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h6M9 16h6" />
        </svg>
      );
  }
}

export interface AdminShellProps {
  username: string;
  roleLabel: string;
  menu: AdminMenuGroup[];
  badges: { reviews: number };
  /** 点击左上角 Logo 的落地页（默认第一个有权限的菜单） */
  homeHref?: string;
  children: ReactNode;
}

export function AdminShell({ username, roleLabel, menu, badges, homeHref, children }: AdminShellProps) {
  const [activePath, setActivePath] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onNav = (e: Event) => {
      const detail = (e as CustomEvent<{ path: string | null }>).detail;
      setActivePath(detail?.path ?? null);
    };
    window.addEventListener("aion2:nav-active", onNav);
    return () => window.removeEventListener("aion2:nav-active", onNav);
  }, []);

  const allItems = menu.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title })));
  const active = allItems.find((i) => i.href === activePath) ?? allItems[0];
  const initial = (username || "?").slice(0, 1).toUpperCase();

  return (
    <div className="flex min-h-screen bg-abyss text-ink">
      {/* 移动端遮罩 */}
      {open && (
        <button
          type="button"
          aria-label="关闭菜单"
          className="fixed inset-0 z-30 bg-[var(--c-scrim)] lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* 左侧菜单 */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[232px] shrink-0 flex-col border-r border-line bg-abyss-deep transition-transform duration-300 ease-out-expo lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <Link
          href={homeHref ?? "/admin"}
          className="flex items-center gap-2.5 border-b border-line px-4 pb-3.5 pt-4"
        >
          <svg viewBox="0 0 10 10" className="h-2.5 w-2.5 shrink-0" aria-hidden>
            <path d="M5 0L10 5L5 10L0 5Z" fill="var(--c-gold)" />
          </svg>
          <div>
            <span className="block text-sm font-semibold leading-tight tracking-wide">
              永恒之塔 2
            </span>
            <span className="block text-[10px] uppercase tracking-[0.24em] text-gold-soft/80">
              Admin Console
            </span>
          </div>
        </Link>

        <nav className="flex-1 overflow-y-auto px-2 pb-4 pt-2.5" aria-label="后台菜单">
          {menu.map((group) => (
            <div key={group.title} className="mt-3.5 first:mt-1">
              <div className="px-2.5 pb-1.5 text-[11px] uppercase tracking-[0.18em] text-ink-faint">
                {group.title}
              </div>
              {group.items.map((item) => {
                const on = active?.href === item.href;
                const badge = item.badge ? badges[item.badge] : 0;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={on ? "page" : undefined}
                    className={`relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition-colors duration-200 ease-out-expo ${
                      on
                        ? "bg-surface text-ink"
                        : "text-ink-dim hover:bg-surface hover:text-ink"
                    }`}
                  >
                    {on && (
                      <span
                        aria-hidden
                        className="absolute bottom-2 left-0 top-2 w-0.5 rounded bg-gold"
                      />
                    )}
                    <Icon name={item.icon} />
                    {item.label}
                    {badge > 0 && (
                      <span className="ml-auto inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gold px-1.5 font-mono text-[11px] font-semibold text-on-gold">
                        {badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-line px-2 py-2.5">
          <Link
            href="/"
            className="flex h-8 items-center gap-2 rounded-lg px-2.5 text-[13px] text-ink-faint transition-colors hover:bg-surface hover:text-ink"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 6l-6 6 6 6" />
            </svg>
            返回前台
          </Link>
        </div>
      </aside>

      {/* 右侧 */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-abyss px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2 text-[13px] text-ink-dim">
            <button
              type="button"
              aria-label="打开菜单"
              onClick={() => setOpen(true)}
              className="mr-1 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-dim hover:text-ink lg:hidden"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <span>{active?.group ?? "后台"}</span>
            <span className="text-ink-faint">/</span>
            <span className="truncate font-medium text-ink">{active?.label ?? ""}</span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <ThemeToggle />
            <div className="flex h-8 items-center gap-2 rounded-full border border-line pl-1 pr-2.5">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-line bg-surface-2 text-[11px] font-semibold text-gold-soft">
                {initial}
              </span>
              <span className="hidden text-xs text-ink sm:inline">{username}</span>
              <span className="hidden text-[11px] text-ink-faint md:inline">· {roleLabel}</span>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="ml-1 text-[11px] text-ink-faint underline-offset-2 hover:text-ink hover:underline"
                  title="退出登录"
                >
                  退出
                </button>
              </form>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-24 pt-6 lg:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
