import Link from "next/link";
import { NavPath } from "@/components/NavPath";
import { NewsForm } from "@/components/admin/NewsForm";
import { Card, EmptyState, Forbidden, PageHead, btnCls } from "@/components/admin/AdminUi";
import { getAdminContext, hasPermission } from "@/lib/admin/auth";
import { getNewsEditorData } from "@/lib/events/admin-dal";

export const instant = false;
export const metadata = { title: "编辑新闻 · 后台" };

export default async function EditNewsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getAdminContext();
  if (!hasPermission(ctx, "events.edit")) return <Forbidden need="编辑内容" />;

  const { id: raw } = await params;
  const id = Number(raw);
  const ed = Number.isInteger(id) && id > 0 ? await getNewsEditorData(id) : null;

  if (!ed) {
    return (
      <>
        <NavPath path="/admin/news" />
        <PageHead title="新闻不存在" />
        <Card>
          <EmptyState>
            未找到 ID 为 {raw} 的新闻（可能已被删除）。
            <div className="mt-3">
              <Link href="/admin/news" className={btnCls}>
                ← 返回新闻管理
              </Link>
            </div>
          </EmptyState>
        </Card>
      </>
    );
  }

  return (
    <>
      <NavPath path="/admin/news" />
      <PageHead
        title={ed.row.title}
        desc={`ID #${ed.row.id} · slug ${ed.row.slug}`}
        actions={
          <Link href="/admin/news" className={btnCls}>
            ← 返回列表
          </Link>
        }
      />
      <NewsForm
        initial={ed.form}
        mode="edit"
        status={ed.row.status}
        source={ed.source}
        revisionStatus={ed.revisionStatus}
        reviewNote={ed.reviewNote}
        canEdit
      />
    </>
  );
}
