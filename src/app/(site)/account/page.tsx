import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUserId } from "@/lib/auth/session";
import { getUserById } from "@/lib/auth/dal";
import { extraAvatar } from "@/lib/auth/extra";
import type { UserInfoExtra } from "@/lib/auth/extra";
import { resolveAvatar } from "@/lib/avatar";
import type { UserRole, UserStatus } from "@/lib/db/schema";
import { AccountPageClient } from "@/components/account/AccountPageClient";

/**
 * 用户中心（U6）：弹出层为主（Nav 用户菜单打开），本页为直达 fallback。
 *
 * - 未登录 → redirect("/")（RSC guard；client 双保险）。
 * - SessionUser 组装同 Nav 生产者页（dal.getSessionUserByAuthId 或手写 hydrate）。
 * - 注：动态渲染（cookies）→ 无 Suspense PPR 坑（同 V4.1 教训）。
 */

export const metadata: Metadata = {
  title: "用户中心",
  description: "头像、用户名、密码与安全邮箱设置。",
};

/** U6：整页动态（cookie session guard）；不走 PPR。 */
export const instant = false;

export default async function AccountPage() {
  const userId = await getSessionUserId();
  if (userId === null) redirect("/");

  const row = await getUserById(userId);
  if (row === null) redirect("/");

  const user = {
    id: row.id,
    username: row.username,
    vblogId: row.vblogId,
    role: row.role as UserRole,
    status: row.status as UserStatus,
    avatar: await resolveAvatar(
      row.id,
      extraAvatar(row.extra as UserInfoExtra | null | undefined),
    ),
    securityEmail: row.securityEmail,
  };

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-10">
      <AccountPageClient user={user} />
    </div>
  );
}