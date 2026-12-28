import { redirect } from "next/navigation";
import { getAdminContext } from "@/lib/admin/auth";
import { adminLandingHref } from "@/lib/admin/menu";

export const instant = false;

/** /admin → 第一个有权限的菜单项（默认 /admin/events；全无权限 → /admin/forbidden） */
export default async function AdminIndexPage() {
  const ctx = await getAdminContext();
  if (!ctx) redirect("/login?next=/admin");
  redirect(adminLandingHref(ctx));
}
