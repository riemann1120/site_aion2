import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getAdminContext } from "@/lib/admin/auth";
import { getSessionUserId } from "@/lib/auth/session";

/**
 * 后台根布局（(admin) 路由组）— admin_system.md §2.2。
 *
 * 只做守卫，不带公开站 Nav/Footer，也不渲染壳：
 *   - 未登录 → /login?next=/admin（proxy 已乐观拦一次，这里兜底无效 cookie）；
 *   - 已登录但不在白名单 / 被禁用 → /?admin=denied；
 *   - 页面级权限在各页面 / 各 action 内校验；
 *   - 壳（侧栏 + 顶栏）在 (console)/layout.tsx，预览页 /admin/preview/* 不套壳。
 */

export const instant = false;

export const metadata: Metadata = {
  title: "后台 · 永恒之塔2 国服资料站",
  robots: { index: false, follow: false },
};

export default async function AdminRootLayout({ children }: { children: ReactNode }) {
  const ctx = await getAdminContext();
  if (!ctx) {
    const uid = await getSessionUserId();
    if (uid === null) redirect("/login?next=/admin");
    redirect("/?admin=denied");
  }
  return <>{children}</>;
}
