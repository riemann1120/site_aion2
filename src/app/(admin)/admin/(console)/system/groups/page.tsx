import { NavPath } from "@/components/NavPath";
import { GroupsClient, type GroupCardData } from "@/components/admin/GroupsClient";
import { Forbidden, PageHead } from "@/components/admin/AdminUi";
import { getAdminContext, hasPermission } from "@/lib/admin/auth";
import { listAdmins, listGroupsWithData } from "@/lib/events/admin-dal";

export const instant = false;
export const metadata = { title: "用户组与权限 · 后台" };

export default async function AdminGroupsPage() {
  const ctx = await getAdminContext();
  if (!hasPermission(ctx, "system.groups")) return <Forbidden need="用户组与权限" />;

  const [groups, admins] = await Promise.all([listGroupsWithData(), listAdmins()]);
  const cards: GroupCardData[] = groups.map((g) => ({
    id: g.id,
    name: g.name,
    description: g.description,
    isSystem: g.isSystem,
    members: g.members,
    permissions: g.permissions,
  }));

  return (
    <>
      <NavPath path="/admin/system/groups" />
      <PageHead
        title="用户组与权限"
        desc="用户 → 组 → 权限（多对多）。有效权限 = 所属各组权限的并集；超级管理员组（系统内置）恒拥有全部权限。"
      />
      <GroupsClient
        groups={cards}
        admins={admins.map((a) => ({ userId: a.userId, username: a.username }))}
      />
    </>
  );
}
