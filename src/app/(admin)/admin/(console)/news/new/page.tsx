import Link from "next/link";
import { NavPath } from "@/components/NavPath";
import { NewsForm } from "@/components/admin/NewsForm";
import { Forbidden, PageHead, btnCls } from "@/components/admin/AdminUi";
import { getAdminContext, hasPermission } from "@/lib/admin/auth";
import type { NewsFormValues } from "@/lib/events/admin-dal";
import { toCstLocal } from "@/lib/events/validation";
import { nowCst } from "@/lib/db/time";

export const instant = false;
export const metadata = { title: "新建新闻 · 后台" };

export default async function NewNewsPage() {
  const ctx = await getAdminContext();
  if (!hasPermission(ctx, "events.edit")) return <Forbidden need="编辑内容" />;

  const initial: NewsFormValues = {
    slug: "",
    title: "",
    category: "announcement",
    excerpt: "",
    content: "",
    coverImage: "",
    coverAlt: "",
    source: "官方公告",
    sourceUrl: "",
    isPinned: false,
    publishedAt: toCstLocal(nowCst()),
  };

  return (
    <>
      <NavPath path="/admin/news" />
      <PageHead
        title="新建新闻"
        desc="保存后为草稿，不会出现在公开页；提交审核并由其他审核人通过后才会上线。"
        actions={
          <Link href="/admin/news" className={btnCls}>
            ← 返回列表
          </Link>
        }
      />
      <NewsForm initial={initial} mode="new" canEdit />
    </>
  );
}
