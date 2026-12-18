"use client";

import { useEffect } from "react";
import Link from "next/link";

/**
 * /login 落地引导（U3 / D15）：
 * - 客户端挂载后派发 aion2:open-login 事件 → Nav 的 LoginModal 自动弹出（带 next）。
 * - 页面上同时给出「打开登录框」按钮（事件被拦截/弹窗被关后可再次触发）与
 *   「返回首页」链接。
 */
export function LoginLanding({ next }: { next: string | null }) {
  const openLogin = () => {
    window.dispatchEvent(
      new CustomEvent("aion2:open-login", { detail: { next } }),
    );
  };

  useEffect(() => {
    // 首帧后派发：确保 Nav 的事件监听已挂载（Nav 在 Suspense 流式槽内）
    const t = window.setTimeout(openLogin, 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-center shadow-[0_24px_60px_var(--c-shadow)] md:p-7">
      <p className="text-sm text-ink">需要登录后才能继续访问</p>
      <p className="mt-1.5 text-xs text-ink-faint">
        {next ? `登录后将返回：${next}` : "登录后可发布、互动并查看关注与粉丝列表。"}
      </p>
      <div className="mt-5 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={openLogin}
          className="rounded-full bg-gold py-2.5 text-sm font-semibold text-on-gold transition-all hover:bg-gold-soft hover:shadow-[0_0_18px_var(--c-gold-glow-sm)]"
        >
          登录
        </button>
        <Link
          href="/"
          className="rounded-full border border-line py-2 text-xs text-ink-dim transition-colors hover:border-gold/40 hover:text-ink"
        >
          返回首页
        </Link>
      </div>
    </div>
  );
}
