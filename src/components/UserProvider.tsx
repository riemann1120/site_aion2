/**
 * UserProvider（U4 全局登录态；user_system.md U4「UserProvider + Suspense」）。
 *
 * 用法：root layout 包住整页：
 *   <UserProvider><NavSlot /><PageContent /></UserProvider>
 *
 * - 服务端读会话（getSessionUserId → getUserById）在 Suspense 内异步完成；
 *   期间 children 立即可渲染（壳静态 / PPR 壳不被会话读阻塞）。
 * - 结果写入 Context（SessionUser | null），客户端组件 useUser() 消费。
 * - 会话读取失败（DB 抖动）→ 按未登录处理（不阻断页面）。
 *
 * 注：本文件是 Server Component（无 "use client"）；Context 定义在
 * UserContext.tsx（"use client"），Nav 等客户端组件通过 useUser() 读取。
 */

import { Suspense } from "react";
import { getSessionUserId } from "@/lib/auth/session";
import { getUserById } from "@/lib/auth/dal";
import { extraAvatar } from "@/lib/auth/extra";
import type { UserInfoExtra } from "@/lib/auth/extra";
import { resolveAvatar } from "@/lib/avatar";
import type { SessionUser } from "@/lib/db/schema";
import { UserContextProvider } from "./UserContext";
import { Nav } from "./Nav";

/**
 * 当前请求的会话用户（RSC；无会话 / 异常 → null）。
 *
 * 预渲染期（静态壳阶段）cookies() 会被拒绝（React 以 digest 标记的
 * HANGING_PROMISE_REJECTION 控制流），这是 Cache Components 的正常机制：
 * 静默按未登录处理（null），不当作错误打日志——否则每次 build/预渲染都会刷屏。
 * 仅非预渲染期的真实异常（DB/Redis 抖动）才 console.error。
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const uid = await getSessionUserId();
    if (uid === null) return null;
    const row = await getUserById(uid);
    if (!row) return null;
    return {
      id: row.id,
      username: row.username,
      vblogId: row.vblogId,
      role: row.role as SessionUser["role"],
      status: row.status as SessionUser["status"],
      // 读侧归一：旧 dataURL 懒转成静态 URL（已 URL 原样返回）
      avatar: await resolveAvatar(
        row.id,
        extraAvatar(row.extra as UserInfoExtra | null | undefined),
      ),
      securityEmail: row.securityEmail ?? null,
    };
  } catch (e) {
    const digest = (e as { digest?: string } | null)?.digest;
    if (digest === "HANGING_PROMISE_REJECTION") return null;
    console.error("[UserProvider] session read failed:", e);
    return null;
  }
}

/**
 * 会话槽（Suspense 内异步）：读会话 → 写入 Context，同时渲染 Nav。
 * Nav 是客户端组件；user 通过 Context 下发（不再逐页传 props）。
 *
 * 注意：fallback（未登录 Nav）不能与 SessionSlot 内 Nav 争抢/重复挂载——
 * 预渲染期（cookies() 在静态壳阶段被拒绝）fallback 必须只渲染静态占位，
 * 不读取会话、不触碰 cookies。
 */
async function SessionSlot() {
  const user = await getSessionUser();
  return (
    <UserContextProvider user={user}>
      <Nav />
    </UserContextProvider>
  );
}

/** 预渲染/流式期间占位（无会话读；与 Nav 同高避免布局跳动）。 */
function NavFallback() {
  return (
    <header className="sticky top-0 z-50 px-3 pt-3 md:px-6">
      <div className="mx-auto h-[52px] max-w-7xl rounded-2xl border border-line bg-[var(--c-overlay)] backdrop-blur-md" />
    </header>
  );
}

/**
 * 包整页：Nav 在 Suspense 槽内流式（壳静态）；children 直接渲染。
 */
export function UserProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={<NavFallback />}>
        <SessionSlot />
      </Suspense>
      {children}
    </>
  );
}
