import Link from "next/link";
import { NavPath } from "@/components/NavPath";
import { ActivityForm } from "@/components/admin/ActivityForm";
import { Forbidden, PageHead, btnCls } from "@/components/admin/AdminUi";
import { getAdminContext, hasPermission } from "@/lib/admin/auth";
import type { ActivityFormValues } from "@/lib/events/admin-dal";
import { toCstLocal } from "@/lib/events/validation";
import { nowCst } from "@/lib/db/time";

export const instant = false;
export const metadata = { title: "新建活动 · 后台" };

export default async function NewActivityPage() {
  const ctx = await getAdminContext();
  if (!hasPermission(ctx, "events.edit")) return <Forbidden need="编辑内容" />;

  const now = nowCst();
  const initial: ActivityFormValues = {
    slug: "",
    title: "",
    kicker: "",
    category: "creative",
    summary: "",
    description: "",
    reward: "",
    coverImage: "",
    coverAlt: "",
    ctaLabel: "查看详情",
    ctaHref: "",
    secondaryLabel: "",
    secondaryHref: "",
    sortOrder: 0,
    startAt: toCstLocal(now),
    endAt: toCstLocal(new Date(now.getTime() + 7 * 86400 * 1000)),
    isFeatured: false,
  };

  return (
    <>
      <NavPath path="/admin/events" />
      <PageHead
        title="新建活动"
        desc="保存后为草稿，不会出现在公开页；提交审核并由其他审核人通过后才会上线。"
        actions={
          <Link href="/admin/events" className={btnCls}>
            ← 返回列表
          </Link>
        }
      />
      <ActivityForm initial={initial} mode="new" canEdit />
    </>
  );
}
