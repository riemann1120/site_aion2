"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SessionUser } from "@/lib/db/schema";
import { logoutAction } from "@/app/actions/login";
import { GoldDiamond, Icon } from "./icons";
import { LoginModal } from "./auth/LoginModal";
import { RegisterModal } from "./auth/RegisterModal";
import { AccountClient } from "./account/AccountClient";
import { ThemeToggle } from "./ThemeToggle";
import { useUser } from "./UserContext";
import { GUIDE_ARTICLES, LEVELING_ARTICLES } from "@/data/guides/catalog";

const links = [
  { label: "首页", href: "/#top" },
  { label: "数据库", href: "/#database" },
  { label: "地图", href: "/maps" },
];

/** 攻略下拉分组（桌面 / 移动端共用） */
const guideGroups = [
  {
    key: "guides",
    title: "指南 · Guides",
    href: "/guides",
    allLabel: "全部指南",
    items: GUIDE_ARTICLES.map((a) => ({
      href: `/guides/${a.slug}`,
      label: a.navLabel.zh,
    })),
  },
  {
    key: "leveling",
    title: "升级 · Leveling",
    href: "/leveling",
    allLabel: "全部升级指南",
    items: LEVELING_ARTICLES.map((a) => ({
      href: `/leveling/${a.slug}`,
      label: a.navLabel.zh,
    })),
  },
];

/** P2 统一交互语言：文本链接 = 金色下划线扫入 + 键盘焦点金环 */
const linkFocus =
  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";
const btnFocus =
  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";

/**
 * 顶栏（U4：Nav 提升到 root layout）。
 * 登录态来自 UserContext（服务端 UserProvider 写入；Suspense 槽内流式）。
 */
export function Nav() {
  const user = useUser();
  const [open, setOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [regOpen, setRegOpen] = useState(false);
  const [acctOpen, setAcctOpen] = useState(false);
  const [guidesOpen, setGuidesOpen] = useState(false);
  /** 当前入口高亮（由页面内 <NavPath /> 挂载时派发 aion2:nav-active 设置；不用 URL hook 以规避 layout 级 CLIENT_HOOK_DYNAMIC） */
  const [activePath, setActivePath] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const onActive = (e: Event) => {
      const detail = (e as CustomEvent<{ path?: string | null }>).detail;
      setActivePath(detail?.path ?? null);
    };
    window.addEventListener("aion2:nav-active", onActive);
    return () => window.removeEventListener("aion2:nav-active", onActive);
  }, []);

  // ?next= 深链回跳（D15）：proxy.ts 未登录重定向到 /login?next=<原路径>。
  // /login 页内派发 aion2:open-login 事件（带 next）→ 自动弹登录框。
  // 注意：Nav 位于 root layout 的 Suspense 槽内，不能直接调用 useSearchParams
  // （Cache Components 下预渲染期会报 CLIENT_HOOK_DYNAMIC）；next 仅来自事件 detail，
  // 不依赖 URL 读取。
  const [loginNext, setLoginNext] = useState<string | null>(null);
  useEffect(() => {
    const onIntent = (e: Event) => {
      const detail = (e as CustomEvent<{ next?: string | null }>).detail;
      if (detail?.next) setLoginNext(detail.next);
      setLoginOpen(true);
    };
    window.addEventListener("aion2:open-login", onIntent);
    return () => window.removeEventListener("aion2:open-login", onIntent);
  }, []);

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 md:px-6">
      <div className="mx-auto max-w-7xl rounded-2xl border border-line bg-[var(--c-overlay)] px-4 py-2.5 backdrop-blur-md md:px-5">
        <div className="flex items-center justify-between gap-4">
          {/* Logo：金色菱形 + 站名 */}
          <a
            href="#top"
            className={`flex shrink-0 items-center gap-2.5 rounded-sm ${linkFocus}`}
          >
            <GoldDiamond className="h-2.5 w-2.5" />
            <span className="leading-tight">
              <span className="block text-[15px] font-semibold tracking-wide">
                永恒之塔2
              </span>
              <span className="block whitespace-nowrap text-[10px] uppercase tracking-[0.28em] text-gold-soft/80">
                Aion 2 · 国服资料站
              </span>
            </span>
          </a>

          {/* 桌面导航：P2 hover = 金色下划线自左扫入（expo 缓动） */}
          <nav className="hidden items-center gap-6 lg:flex">
            {links.map((l) => {
              const active = activePath === l.href;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative rounded-sm text-sm transition-colors after:absolute after:-bottom-1 after:left-0 after:h-px after:w-full after:origin-left after:bg-gold-soft/80 after:transition-transform after:duration-300 after:ease-out-expo motion-reduce:after:transition-none ${linkFocus} ${
                    active
                      ? "text-gold-soft after:scale-x-100"
                      : "text-ink-dim after:scale-x-0 hover:text-ink hover:after:scale-x-100"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
            {/* 攻略：可展开菜单（指南 / 升级两组，对齐参考站 Guides 双列下拉） */}
            <div className="group relative">
              <Link
                href="/guides"
                className={`relative inline-flex items-center gap-1 rounded-sm text-sm text-ink-dim transition-colors after:absolute after:-bottom-1 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-gold-soft/80 after:transition-transform after:duration-300 after:ease-out-expo hover:text-ink hover:after:scale-x-100 group-focus-within:text-ink motion-reduce:after:transition-none ${linkFocus}`}
              >
                攻略
                <Icon
                  name="chevron"
                  className="h-3 w-3 text-gold-soft/70 transition-transform duration-200 group-hover:rotate-180 group-focus-within:rotate-180"
                />
              </Link>
              <div className="pointer-events-none absolute right-0 top-full z-50 pt-2 opacity-0 transition duration-150 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                <div className="flex gap-1 rounded-xl border border-line bg-surface-2 p-1.5 shadow-[0_16px_40px_var(--c-shadow-strong)]">
                  {guideGroups.map((g, gi) => (
                    <div
                      key={g.key}
                      className={`min-w-[168px] px-1 ${gi > 0 ? "border-l border-line" : ""}`}
                    >
                      <p className="px-3 pb-1 pt-1.5 font-display text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-soft/70">
                        {g.title}
                      </p>
                      <ul>
                        {g.items.map((it) => (
                          <li key={it.href}>
                            <Link
                              href={it.href}
                              className={`block whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] text-ink-dim transition-colors hover:bg-gold/10 hover:text-gold-soft ${linkFocus}`}
                            >
                              {it.label}
                            </Link>
                          </li>
                        ))}
                        <li>
                          <Link
                            href={g.href}
                            className={`block whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-medium text-gold-soft/90 transition-colors hover:bg-gold/10 hover:text-gold-soft ${linkFocus}`}
                          >
                            {g.allLabel} →
                          </Link>
                        </li>
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <Link
              href="/forum"
              aria-current={activePath === "/forum" ? "page" : undefined}
              className={`relative rounded-sm text-sm transition-colors after:absolute after:-bottom-1 after:left-0 after:h-px after:w-full after:origin-left after:bg-gold-soft/80 after:transition-transform after:duration-300 after:ease-out-expo motion-reduce:after:transition-none ${linkFocus} ${
                activePath === "/forum"
                  ? "text-gold-soft after:scale-x-100"
                  : "text-ink-dim after:scale-x-0 hover:text-ink hover:after:scale-x-100"
              }`}
            >
              论坛
            </Link>
            {/* 活动：站内运营活动 + 官方新闻（/events；2026-12-28） */}
            <Link
              href="/events"
              aria-current={activePath === "/events" ? "page" : undefined}
              className={`relative rounded-sm text-sm transition-colors after:absolute after:-bottom-1 after:left-0 after:h-px after:w-full after:origin-left after:bg-gold-soft/80 after:transition-transform after:duration-300 after:ease-out-expo motion-reduce:after:transition-none ${linkFocus} ${
                activePath === "/events"
                  ? "text-gold-soft after:scale-x-100"
                  : "text-ink-dim after:scale-x-0 hover:text-ink hover:after:scale-x-100"
              }`}
            >
              活动
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {/* 欢迎词（U2d/U2e；移动端两行）：登录态、header 空档区。
                ≥lg 同行「欢迎回来，用户名」；<lg 两行——用户名金色落第二行（11px，高度与 logo 块相当）。 */}
            {user && (
              <>
                <span className="min-w-0 max-w-[18ch] text-[11px] leading-[1.35] text-ink-dim lg:hidden">
                  <span className="block truncate">欢迎回来</span>
                  <span className="block truncate text-gold-soft">
                    {user.username}
                  </span>
                </span>
                <span className="hidden min-w-0 max-w-[18ch] truncate text-xs text-ink-dim lg:block">
                  欢迎回来，<span className="text-gold-soft">{user.username}</span>
                </span>
              </>
            )}
            {/* 搜索（V4：→ /search?q=；微博内容 + 用户名 LIKE；⌘K 交互余量） */}
            <Link
              href="/search"
              aria-label="搜索"
              className={`hidden items-center gap-2 rounded-full border border-line bg-surface/70 px-3.5 py-1.5 text-xs text-ink-dim transition-colors hover:border-gold/40 hover:text-ink sm:flex ${btnFocus}`}
            >
              <Icon name="search" className="h-3.5 w-3.5" />
              <span>搜索</span>
              <kbd className="rounded border border-line px-1.5 py-px font-mono text-[10px] text-ink-faint">
                ⌘K
              </kbd>
            </Link>
            {user ? (
              <div className="hidden md:block">
                <UserMenu user={user} onAccount={() => setAcctOpen(true)} />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className={`hidden rounded-full border border-gold/40 px-4 py-1.5 text-xs text-gold-soft transition-colors hover:border-gold/70 hover:bg-gold/10 md:block ${btnFocus}`}
              >
                登录
              </button>
            )}
            {!user && (
              <button
                type="button"
                className={`hidden rounded-full bg-gold px-4 py-1.5 text-xs font-semibold text-on-gold transition-all hover:bg-gold-soft hover:shadow-[0_0_18px_var(--c-gold-glow-sm)] md:block ${btnFocus}`}
                onClick={() => setRegOpen(true)}
              >
                注册
              </button>
            )}
            {/* 主题切换（深色 ↔ 浅色；第四十二轮） */}
            <ThemeToggle />
            {/* 移动端搜索入口（V4；桌面搜索钮 hidden sm:flex → 移动端不可见，
                补一个图标钮，aria-label 同语义） */}
            <Link
              href="/search"
              aria-label="搜索"
              className={`rounded-full border border-line p-2 text-ink-dim transition-colors hover:border-gold/40 hover:text-ink sm:hidden ${btnFocus}`}
            >
              <Icon name="search" className="h-4 w-4" />
            </Link>
            {/* 移动端菜单 */}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className={`rounded-full border border-line p-2 text-ink-dim transition-colors hover:border-gold/40 lg:hidden ${btnFocus}`}
              aria-label="菜单"
            >
              <Icon name={open ? "close" : "menu"} className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 移动端下拉 */}
        {open && (
          <nav className="mt-2 grid gap-1 border-t border-line pt-2 lg:hidden">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                aria-current={activePath === l.href ? "page" : undefined}
                className={`rounded-lg px-3 py-2 text-sm hover:bg-surface hover:text-ink ${linkFocus} ${
                  activePath === l.href
                    ? "font-medium text-gold-soft"
                    : "text-ink-dim"
                }`}
              >
                {l.label}
              </Link>
            ))}
            {/* 攻略折叠面板（指南 / 升级两组） */}
            <button
              type="button"
              onClick={() => setGuidesOpen((v) => !v)}
              aria-expanded={guidesOpen}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm text-ink-dim hover:bg-surface hover:text-ink ${linkFocus}`}
            >
              <span>攻略</span>
              <Icon
                name="chevron"
                className={`h-4 w-4 text-ink-faint transition-transform ${
                  guidesOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {guidesOpen && (
              <div className="rounded-lg border border-line bg-surface/60 px-2 pb-2">
                {guideGroups.map((g) => (
                  <div key={g.key} className="pt-2">
                    <p className="px-3 pb-1 font-display text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-soft/70">
                      {g.title}
                    </p>
                    <div className="grid grid-cols-2 gap-x-1">
                      {g.items.map((it) => (
                        <Link
                          key={it.href}
                          href={it.href}
                          onClick={() => setOpen(false)}
                          className={`rounded-lg px-3 py-1.5 text-[13px] text-ink-dim hover:bg-surface hover:text-ink ${linkFocus}`}
                        >
                          {it.label}
                        </Link>
                      ))}
                      <Link
                        href={g.href}
                        onClick={() => setOpen(false)}
                        className={`rounded-lg px-3 py-1.5 text-[13px] font-medium text-gold-soft/90 hover:bg-surface hover:text-gold-soft ${linkFocus}`}
                      >
                        {g.allLabel} →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Link
              href="/forum"
              onClick={() => setOpen(false)}
              aria-current={activePath === "/forum" ? "page" : undefined}
              className={`rounded-lg px-3 py-2 text-sm hover:bg-surface hover:text-ink ${linkFocus} ${
                activePath === "/forum"
                  ? "font-medium text-gold-soft"
                  : "text-ink-dim"
              }`}
            >
              论坛
            </Link>
            {/* 活动（移动端） */}
            <Link
              href="/events"
              onClick={() => setOpen(false)}
              aria-current={activePath === "/events" ? "page" : undefined}
              className={`rounded-lg px-3 py-2 text-sm hover:bg-surface hover:text-ink ${linkFocus} ${
                activePath === "/events"
                  ? "font-medium text-gold-soft"
                  : "text-ink-dim"
              }`}
            >
              活动
            </Link>
            {user ? (
              <>
                <div className="flex items-center gap-2.5 px-3 py-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gold/50 bg-gold/15 text-gold-soft">
                    <Icon name="user" className="h-4 w-4" />
                  </span>
                  <span className="flex-1 truncate text-sm text-ink">
                    {user.username}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await logoutAction();
                      setOpen(false);
                      router.refresh();
                    }}
                    className={`rounded-full border border-line px-3.5 py-1.5 text-xs text-ink-dim transition-colors hover:border-ember/50 hover:text-ember ${btnFocus}`}
                  >
                    退出登录
                  </button>
                </div>
                {/* U6：用户中心（弹出层） */}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setAcctOpen(true);
                  }}
                  className={`rounded-lg px-3 py-2 text-left text-sm text-ink-dim hover:bg-surface hover:text-ink ${btnFocus}`}
                >
                  用户中心
                </button>
              </>
            ) : (
              <div className="flex gap-2 px-3 py-2">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setLoginOpen(true);
                  }}
                  className={`flex-1 rounded-full border border-gold/40 px-4 py-2 text-xs text-gold-soft transition-colors hover:bg-gold/10 ${btnFocus}`}
                >
                  登录
                </button>
                <button
                  type="button"
                  className={`flex-1 rounded-full bg-gold px-4 py-2 text-xs font-semibold text-on-gold transition-all hover:bg-gold-soft hover:shadow-[0_0_18px_var(--c-gold-glow-sm)] ${btnFocus}`}
                  onClick={() => {
                    setOpen(false);
                    setRegOpen(true);
                  }}
                >
                  注册
                </button>
              </div>
            )}
          </nav>
        )}
      </div>

      <LoginModal
        open={loginOpen}
        next={loginNext}
        onClose={() => setLoginOpen(false)}
        onRegister={() => {
          setLoginOpen(false);
          setRegOpen(true);
        }}
      />
      <RegisterModal open={regOpen} onClose={() => setRegOpen(false)} />
      {user && (
        <AccountClient
          user={user}
          open={acctOpen}
          onClose={() => setAcctOpen(false)}
        />
      )}
    </header>
  );
}

/** 登录态头像（U2c）：首字母圆徽 + 浮层（用户名 / 退出登录）；点击外部关闭。 */
function UserMenu({
  user,
  onAccount,
}: {
  user: SessionUser;
  onAccount: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  return (
    <div ref={ref} className="relative hidden md:block">
      <button
        type="button"
        aria-label="用户菜单"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-gold/50 bg-gold/15 text-gold-soft transition-colors hover:border-gold hover:bg-gold/25 ${btnFocus}`}
      >
        {user.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.avatar}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <Icon name="user" className="h-4 w-4" />
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-10 z-50 w-48 rounded-xl border border-line bg-surface-2 p-2 shadow-[0_16px_40px_var(--c-shadow-strong)]">
          <p className="truncate px-2 pb-2 pt-1 text-sm text-ink">
            {user.username}
          </p>
          {/* V3：我的主页（/u/<vblogId>；UserProfileCard + 我的微博） */}
          <Link
            href={`/u/${user.vblogId}`}
            onClick={() => setOpen(false)}
            className={`block rounded-lg px-2 py-1.5 text-left text-xs text-ink-dim transition-colors hover:bg-surface hover:text-ink ${btnFocus}`}
          >
            我的主页
          </Link>
          {/* U6：用户中心（弹出层；头像/用户名/密码重设/安全邮箱） */}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onAccount();
            }}
            className={`w-full rounded-lg px-2 py-1.5 text-left text-xs text-ink-dim transition-colors hover:bg-surface hover:text-ink ${btnFocus}`}
          >
            用户中心
          </button>
          {/* V3：我的粉丝（/u/<vblogId>/follower） */}
          <Link
            href={`/u/${user.vblogId}/follower`}
            onClick={() => setOpen(false)}
            className={`block rounded-lg px-2 py-1.5 text-left text-xs text-ink-dim transition-colors hover:bg-surface hover:text-ink ${btnFocus}`}
          >
            我的粉丝
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logoutAction();
              setOpen(false);
              /* 退出 → 回退论坛列表页（个人页/列表页残留登录态内容 → 回列表；
                 refresh 同步 Nav 未登录态） */
              router.push("/forum");
              router.refresh();
            }}
            className={`w-full rounded-lg px-2 py-1.5 text-left text-xs text-ink-dim transition-colors hover:bg-surface hover:text-ember ${btnFocus}`}
          >
            退出登录
          </button>
        </div>
      )}
    </div>
  );
}
