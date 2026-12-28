import { NavPath } from "@/components/NavPath";
import { AdminsClient, type AdminRowData } from "@/components/admin/AdminsClient";
import { Forbidden, PageHead } from "@/components/admin/AdminUi";
import { getAdminContext, hasPermission } from "@/lib/admin/auth";
import { listAdmins, listGroupsWithData } from "@/lib/events/admin-dal";
import { fmtCst } from "@/lib/db/time";

export const instant = false;
export const metadata = { title: "管理员 · 后台" };

export default async function AdminAdminsPage() {
  const ctx = await getAdminContext();
  if (!ctx || !hasPermission(ctx, "system.admins")) return <Forbidden need="管理员白名单" />;

  const [admins, groups] = await Promise.all([listAdmins(), listGroupsWithData()]);

  const rows: AdminRowData[] = admins.map((a) => ({
    userId: a.userId,
    username: a.username,
    title: a.title,
    status: a.status,
    createdAtLabel: fmtCst(a.createdAt).slice(0, 16),
    groups: a.groups,
  }));
  const groupOptions = groups.map((g) => ({ id: g.id, name: g.name, isSystem: g.isSystem }));

  return (
    <>
      <NavPath path="/admin/system/admins" />
      <PageHead
        title="管理员"
        desc="后台用户沿用站内用户体系：只有加入白名单（admin_user）的站内用户能进入后台，权限由其所属用户组授予。"
      />
      <AdminsClient admins={rows} groups={groupOptions} selfId={ctx.userId} />
    </>
  );
}
