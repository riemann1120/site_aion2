import Link from "next/link";
import type { ReactNode } from "react";
import { getAdminContext } from "@/lib/admin/auth";
import { adminLandingHref, visibleMenu } from "@/lib/admin/menu";
import { getPendingReviewCount } from "@/lib/events/admin-dal";
import { AdminShell } from "@/components/admin/AdminShell";
import { Forbidden } from "@/components/admin/AdminUi";

/**
 * 后台壳布局 — 仅 /admin 下需要左右式界面的页面经过这里（events / news / reviews / system / audit）。
 * /admin/preview/* 不在本组内（独立全屏预览，不套壳）。
 */

export const instant = false;

export default async function AdminConsoleLayout({ children }: { children: ReactNode }) {
  const ctx = await getAdminContext();
  if (!ctx) {
    // 根布局已拦截；这里兜底（类型收窄）
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <Forbidden need="后台访问权限" />
      </main>
    );
  }

  const menu = visibleMenu(ctx);
  if (menu.length === 0) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="space-y-3 text-center">
          <Forbidden need="后台页面权限" />
          <Link href="/" className="text-[13px] text-ink-faint underline-offset-2 hover:text-ink hover:underline">
            ← 返回前台
          </Link>
        </div>
      </main>
    );
  }

  const hasReview = ctx.isSuper || ctx.permissions.has("events.review");
  const pending = hasReview ? await getPendingReviewCount() : 0;
  const roleLabel = ctx.isSuper
    ? "超级管理员"
    : ctx.groups.length > 0
      ? ctx.groups.map((g) => g.name).join("、")
      : "未分组";

  return (
    <AdminShell
      username={ctx.username}
      roleLabel={roleLabel}
      menu={menu}
      badges={{ reviews: pending }}
      homeHref={adminLandingHref(ctx)}
    >
      {children}
    </AdminShell>
  );
}
