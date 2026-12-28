import Link from "next/link";
import { NavPath } from "@/components/NavPath";
import { ActivityForm } from "@/components/admin/ActivityForm";
import { Card, EmptyState, Forbidden, PageHead, btnCls } from "@/components/admin/AdminUi";
import { getAdminContext, hasPermission } from "@/lib/admin/auth";
import { getActivityEditorData } from "@/lib/events/admin-dal";

export const instant = false;
export const metadata = { title: "编辑活动 · 后台" };

export default async function EditActivityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getAdminContext();
  if (!hasPermission(ctx, "events.edit")) return <Forbidden need="编辑内容" />;

  const { id: raw } = await params;
  const id = Number(raw);
  const ed = Number.isInteger(id) && id > 0 ? await getActivityEditorData(id) : null;

  if (!ed) {
    return (
      <>
        <NavPath path="/admin/events" />
        <PageHead title="活动不存在" />
        <Card>
          <EmptyState>
            未找到 ID 为 {raw} 的活动（可能已被删除）。
            <div className="mt-3">
              <Link href="/admin/events" className={btnCls}>
                ← 返回活动管理
              </Link>
            </div>
          </EmptyState>
        </Card>
      </>
    );
  }

  return (
    <>
      <NavPath path="/admin/events" />
      <PageHead
        title={ed.row.title}
        desc={`ID #${ed.row.id} · slug ${ed.row.slug}`}
        actions={
          <Link href="/admin/events" className={btnCls}>
            ← 返回列表
          </Link>
        }
      />
      <ActivityForm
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
