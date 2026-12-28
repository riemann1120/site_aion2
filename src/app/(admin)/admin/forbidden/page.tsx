import Link from "next/link";
import { Forbidden } from "@/components/admin/AdminUi";

export const instant = false;

/** 后台账号无任何可用页面时的落地页（无权限 403 提示，带返回入口） */
export default function AdminForbiddenPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="space-y-4 text-center">
        <Forbidden need="后台页面权限" />
        <p className="text-[12.5px] text-ink-faint">
          已登录但尚未加入任何可用权限组，请联系超级管理员在「用户组与权限」中授权。
        </p>
        <Link
          href="/"
          className="inline-flex h-9 items-center rounded-lg border border-line bg-surface px-3.5 text-[13px] text-ink hover:border-gold/45"
        >
          ← 返回前台
        </Link>
      </div>
    </main>
  );
}
