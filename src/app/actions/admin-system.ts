"use server";

/**
 * 后台系统管理 Server Actions（白名单 / 用户组 / 权限 / 成员）— admin_system.md §4。
 *
 * 约定：
 *   - 白名单增删/禁用/改组：system.admins；
 *   - 组 CRUD / 权限矩阵：system.groups；
 *   - 超级管理员组（id=1）：不可改名/删除/改权限（权限恒为全部），成员可改但至少保留 1 名 active 成员；
 *   - 每次成功写操作写 admin_audit_log。
 */

import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  adminGroup,
  adminGroupMember,
  adminGroupPermission,
  adminUser,
  userInfo,
} from "@/lib/db/schema";
import { nowCst } from "@/lib/db/time";
import { AdminAuthError, requirePermission } from "@/lib/admin/auth";
import { logAdminAudit } from "@/lib/admin/audit";
import {
  isAdminPermission,
  SUPER_GROUP_ID,
} from "@/lib/admin/permissions";
import { searchUsersByUsername } from "@/lib/events/admin-dal";

export type SystemActionResult = {
  ok: boolean;
  error?: string;
  id?: number;
  message?: string;
};

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function authError(e: unknown): SystemActionResult | null {
  if (e instanceof AdminAuthError) {
    return { ok: false, error: e.code === "UNAUTHENTICATED" ? "请先登录" : "无权限执行该操作" };
  }
  return null;
}

/** 除指定用户外，还有几名 active 的超级管理员 */
async function otherActiveSupers(tx: Tx, userId: number): Promise<number> {
  const [r] = await tx
    .select({ n: sql<number>`count(*)` })
    .from(adminGroupMember)
    .innerJoin(adminUser, eq(adminGroupMember.userId, adminUser.userId))
    .where(
      and(
        eq(adminGroupMember.groupId, SUPER_GROUP_ID),
        eq(adminUser.status, "active"),
        ne(adminGroupMember.userId, userId),
      ),
    );
  return Number(r?.n ?? 0);
}

async function isActiveSuper(tx: Tx, userId: number): Promise<boolean> {
  const [r] = await tx
    .select({ n: sql<number>`count(*)` })
    .from(adminGroupMember)
    .innerJoin(adminUser, eq(adminGroupMember.userId, adminUser.userId))
    .where(
      and(
        eq(adminGroupMember.groupId, SUPER_GROUP_ID),
        eq(adminUser.status, "active"),
        eq(adminGroupMember.userId, userId),
      ),
    );
  return Number(r?.n ?? 0) > 0;
}

/* ══════════════════════════════════════════════════════════════
 * 白名单
 * ══════════════════════════════════════════════════════════════ */

export async function grantAdminAction(input: {
  username: string;
  title?: string;
  groupIds?: number[];
}): Promise<SystemActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("system.admins");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const username = input.username.trim();
  if (!username) return { ok: false, error: "请输入站内用户名（精确匹配）" };
  const title = (input.title ?? "").trim().slice(0, 64);
  const now = nowCst();

  try {
    const [user] = await db
      .select({ id: userInfo.id, username: userInfo.username, status: userInfo.status })
      .from(userInfo)
      .where(eq(userInfo.username, username))
      .limit(1);
    if (!user) return { ok: false, error: `未找到站内用户「${username}」` };
    if (user.status !== "active") return { ok: false, error: "该用户已被封禁，无法加入后台白名单" };

    const groupIds = (input.groupIds ?? []).filter((n) => Number.isInteger(n) && n > 0);
    const validGroups = groupIds.length
      ? await db.select({ id: adminGroup.id }).from(adminGroup).where(inArray(adminGroup.id, groupIds))
      : [];

    await db.transaction(async (tx) => {
      await tx
        .insert(adminUser)
        .values({ userId: user.id, title, status: "active", grantedBy: ctx.userId, createdAt: now, updatedAt: now })
        .onDuplicateKeyUpdate({ set: { status: "active", title, updatedAt: now } });
      for (const g of validGroups) {
        await tx
          .insert(adminGroupMember)
          .values({ groupId: g.id, userId: user.id, addedBy: ctx.userId, createdAt: now })
          .onDuplicateKeyUpdate({ set: { groupId: g.id } });
      }
    });

    await logAdminAudit({
      actorId: ctx.userId,
      action: "admin.grant",
      targetType: "admin",
      targetId: user.id,
      summary: `加入后台白名单「${user.username}」${validGroups.length ? `（组 ${validGroups.map((g) => g.id).join(",")}）` : ""}`,
    });
    return { ok: true, id: user.id, message: "已加入后台白名单" };
  } catch (e) {
    console.error("[admin] grantAdmin failed:", e);
    return { ok: false, error: "操作失败，请稍后重试" };
  }
}

export async function setAdminStatusAction(
  userId: number,
  status: "active" | "disabled",
): Promise<SystemActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("system.admins");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const now = nowCst();
  try {
    const result = await db.transaction(async (tx) => {
      const [row] = await tx.select().from(adminUser).where(eq(adminUser.userId, userId)).limit(1).for("update");
      if (!row) return { ok: false as const, error: "管理员不存在" };
      if (status === "disabled" && row.status === "active") {
        if ((await isActiveSuper(tx, userId)) && (await otherActiveSupers(tx, userId)) === 0) {
          return { ok: false as const, error: "至少保留 1 名启用中的超级管理员" };
        }
      }
      await tx.update(adminUser).set({ status, updatedAt: now }).where(eq(adminUser.userId, userId));
      return { ok: true as const, username: row.userId };
    });
    if (!result.ok) return result;
    const [u] = await db.select({ username: userInfo.username }).from(userInfo).where(eq(userInfo.id, userId)).limit(1);
    await logAdminAudit({
      actorId: ctx.userId,
      action: status === "disabled" ? "admin.disable" : "admin.enable",
      targetType: "admin",
      targetId: userId,
      summary: `${status === "disabled" ? "禁用" : "启用"}后台账号「${u?.username ?? `#${userId}`}」`,
    });
    return { ok: true, message: status === "disabled" ? "已禁用" : "已启用" };
  } catch (e) {
    console.error("[admin] setAdminStatus failed:", e);
    return { ok: false, error: "操作失败，请稍后重试" };
  }
}

export async function removeAdminAction(userId: number): Promise<SystemActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("system.admins");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  if (userId === ctx.userId) return { ok: false, error: "不能移除自己（请由其他管理员操作）" };
  try {
    const result = await db.transaction(async (tx) => {
      const [row] = await tx.select().from(adminUser).where(eq(adminUser.userId, userId)).limit(1).for("update");
      if (!row) return { ok: false as const, error: "管理员不存在" };
      if ((await isActiveSuper(tx, userId)) && (await otherActiveSupers(tx, userId)) === 0) {
        return { ok: false as const, error: "至少保留 1 名启用中的超级管理员" };
      }
      await tx.delete(adminUser).where(eq(adminUser.userId, userId));
      return { ok: true as const };
    });
    if (!result.ok) return result;
    const [u] = await db.select({ username: userInfo.username }).from(userInfo).where(eq(userInfo.id, userId)).limit(1);
    await logAdminAudit({
      actorId: ctx.userId,
      action: "admin.revoke",
      targetType: "admin",
      targetId: userId,
      summary: `移出后台白名单「${u?.username ?? `#${userId}`}」`,
    });
    return { ok: true, message: "已移出白名单" };
  } catch (e) {
    console.error("[admin] removeAdmin failed:", e);
    return { ok: false, error: "操作失败，请稍后重试" };
  }
}

export async function setAdminGroupsAction(
  userId: number,
  groupIds: number[],
): Promise<SystemActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("system.admins");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const now = nowCst();
  const ids = [...new Set(groupIds.filter((n) => Number.isInteger(n) && n > 0))];
  try {
    const result = await db.transaction(async (tx) => {
      const [row] = await tx.select().from(adminUser).where(eq(adminUser.userId, userId)).limit(1).for("update");
      if (!row) return { ok: false as const, error: "管理员不存在" };
      const valid = ids.length
        ? await tx.select({ id: adminGroup.id }).from(adminGroup).where(inArray(adminGroup.id, ids))
        : [];
      const validIds = valid.map((g) => g.id);
      const wasSuper = await isActiveSuper(tx, userId);
      const willSuper = validIds.includes(SUPER_GROUP_ID);
      if (wasSuper && !willSuper && (await otherActiveSupers(tx, userId)) === 0) {
        return { ok: false as const, error: "至少保留 1 名启用中的超级管理员" };
      }
      await tx.delete(adminGroupMember).where(eq(adminGroupMember.userId, userId));
      for (const gid of validIds) {
        await tx.insert(adminGroupMember).values({ groupId: gid, userId, addedBy: ctx.userId, createdAt: now });
      }
      return { ok: true as const, groups: validIds };
    });
    if (!result.ok) return result;
    const [u] = await db.select({ username: userInfo.username }).from(userInfo).where(eq(userInfo.id, userId)).limit(1);
    await logAdminAudit({
      actorId: ctx.userId,
      action: "admin.groups.set",
      targetType: "admin",
      targetId: userId,
      summary: `调整「${u?.username ?? `#${userId}`}」用户组为 [${result.groups.join(", ")}]`,
    });
    return { ok: true, message: "已保存用户组" };
  } catch (e) {
    console.error("[admin] setAdminGroups failed:", e);
    return { ok: false, error: "操作失败，请稍后重试" };
  }
}

/* ══════════════════════════════════════════════════════════════
 * 用户组
 * ══════════════════════════════════════════════════════════════ */

export async function createGroupAction(input: {
  name: string;
  description?: string;
}): Promise<SystemActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("system.groups");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const name = input.name.trim().slice(0, 64);
  const description = (input.description ?? "").trim().slice(0, 255);
  if (name.length < 2) return { ok: false, error: "组名至少 2 个字符" };
  const now = nowCst();
  try {
    const dup = await db.select({ id: adminGroup.id }).from(adminGroup).where(eq(adminGroup.name, name)).limit(1);
    if (dup.length > 0) return { ok: false, error: `用户组「${name}」已存在` };
    const [res] = await db
      .insert(adminGroup)
      .values({ name, description, isSystem: 0, createdBy: ctx.userId, createdAt: now, updatedAt: now });
    const id = Number(res.insertId);
    await logAdminAudit({
      actorId: ctx.userId,
      action: "group.create",
      targetType: "group",
      targetId: id,
      summary: `新建用户组「${name}」`,
    });
    return { ok: true, id, message: "已创建用户组" };
  } catch (e) {
    console.error("[admin] createGroup failed:", e);
    return { ok: false, error: "操作失败，请稍后重试" };
  }
}

export async function updateGroupAction(input: {
  id: number;
  name: string;
  description?: string;
}): Promise<SystemActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("system.groups");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const name = input.name.trim().slice(0, 64);
  const description = (input.description ?? "").trim().slice(0, 255);
  if (name.length < 2) return { ok: false, error: "组名至少 2 个字符" };
  const now = nowCst();
  try {
    const [g] = await db.select().from(adminGroup).where(eq(adminGroup.id, input.id)).limit(1);
    if (!g) return { ok: false, error: "用户组不存在" };
    if (g.isSystem === 1) return { ok: false, error: "超级管理员组不可修改" };
    const dup = await db
      .select({ id: adminGroup.id })
      .from(adminGroup)
      .where(and(eq(adminGroup.name, name), ne(adminGroup.id, input.id)))
      .limit(1);
    if (dup.length > 0) return { ok: false, error: `用户组「${name}」已存在` };
    await db.update(adminGroup).set({ name, description, updatedAt: now }).where(eq(adminGroup.id, input.id));
    await logAdminAudit({
      actorId: ctx.userId,
      action: "group.update",
      targetType: "group",
      targetId: input.id,
      summary: `修改用户组「${name}」`,
    });
    return { ok: true, id: input.id, message: "已保存" };
  } catch (e) {
    console.error("[admin] updateGroup failed:", e);
    return { ok: false, error: "操作失败，请稍后重试" };
  }
}

export async function deleteGroupAction(id: number): Promise<SystemActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("system.groups");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  try {
    const [g] = await db.select().from(adminGroup).where(eq(adminGroup.id, id)).limit(1);
    if (!g) return { ok: false, error: "用户组不存在" };
    if (g.isSystem === 1) return { ok: false, error: "超级管理员组不可删除" };
    await db.delete(adminGroup).where(eq(adminGroup.id, id));
    await logAdminAudit({
      actorId: ctx.userId,
      action: "group.delete",
      targetType: "group",
      targetId: id,
      summary: `删除用户组「${g.name}」`,
    });
    return { ok: true, message: "已删除用户组" };
  } catch (e) {
    console.error("[admin] deleteGroup failed:", e);
    return { ok: false, error: "操作失败，请稍后重试" };
  }
}

export async function setGroupPermissionsAction(
  groupId: number,
  permissions: string[],
): Promise<SystemActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("system.groups");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const now = nowCst();
  try {
    const [g] = await db.select().from(adminGroup).where(eq(adminGroup.id, groupId)).limit(1);
    if (!g) return { ok: false, error: "用户组不存在" };
    if (g.isSystem === 1) return { ok: false, error: "超级管理员组权限不可修改（恒为全部）" };
    const perms = [...new Set(permissions.filter(isAdminPermission))];
    await db.transaction(async (tx) => {
      await tx.delete(adminGroupPermission).where(eq(adminGroupPermission.groupId, groupId));
      for (const p of perms) {
        await tx.insert(adminGroupPermission).values({ groupId, permission: p, createdAt: now });
      }
    });
    await logAdminAudit({
      actorId: ctx.userId,
      action: "group.permission.set",
      targetType: "group",
      targetId: groupId,
      summary: `设置用户组「${g.name}」权限 [${perms.join(", ")}]`,
    });
    return { ok: true, message: "已保存权限" };
  } catch (e) {
    console.error("[admin] setGroupPermissions failed:", e);
    return { ok: false, error: "操作失败，请稍后重试" };
  }
}

export async function setGroupMembersAction(
  groupId: number,
  userIds: number[],
): Promise<SystemActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("system.groups");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const now = nowCst();
  const ids = [...new Set(userIds.filter((n) => Number.isInteger(n) && n > 0))];
  try {
    const result = await db.transaction(async (tx) => {
      const [g] = await tx.select().from(adminGroup).where(eq(adminGroup.id, groupId)).limit(1).for("update");
      if (!g) return { ok: false as const, error: "用户组不存在" };
      // 仅允许已加入白名单的用户
      const admins = await tx
        .select({ userId: adminUser.userId })
        .from(adminUser)
        .where(ids.length ? inArray(adminUser.userId, ids) : sql`1 = 0`);
      const validIds = admins.map((a) => a.userId);
      if (groupId === SUPER_GROUP_ID) {
        const currentSupers = await tx
          .select({ userId: adminGroupMember.userId })
          .from(adminGroupMember)
          .where(eq(adminGroupMember.groupId, SUPER_GROUP_ID));
        const removed = currentSupers.filter((m) => !validIds.includes(m.userId));
        if (removed.length > 0) {
          // 校验被移除者里至少留下 1 名 active 超管
          const remainingActive = await tx
            .select({ n: sql<number>`count(*)` })
            .from(adminGroupMember)
            .innerJoin(adminUser, eq(adminGroupMember.userId, adminUser.userId))
            .where(
              and(
                eq(adminGroupMember.groupId, SUPER_GROUP_ID),
                eq(adminUser.status, "active"),
                validIds.length ? inArray(adminGroupMember.userId, validIds) : sql`1 = 0`,
              ),
            );
          if (Number(remainingActive[0]?.n ?? 0) === 0) {
            return { ok: false as const, error: "至少保留 1 名启用中的超级管理员" };
          }
        }
      }
      await tx.delete(adminGroupMember).where(eq(adminGroupMember.groupId, groupId));
      for (const uid of validIds) {
        await tx.insert(adminGroupMember).values({ groupId, userId: uid, addedBy: ctx.userId, createdAt: now });
      }
      return { ok: true as const, name: g.name, count: validIds.length };
    });
    if (!result.ok) return result;
    await logAdminAudit({
      actorId: ctx.userId,
      action: "group.member.set",
      targetType: "group",
      targetId: groupId,
      summary: `设置用户组「${result.name}」成员（${result.count} 人）`,
    });
    return { ok: true, message: "已保存成员" };
  } catch (e) {
    console.error("[admin] setGroupMembers failed:", e);
    return { ok: false, error: "操作失败，请稍后重试" };
  }
}

/* ══════════════════════════════════════════════════════════════
 * 站内用户搜索（添加管理员时按用户名联想）
 * ══════════════════════════════════════════════════════════════ */

export type UserSearchResult = {
  ok: boolean;
  error?: string;
  users?: Array<{ id: number; username: string; status: string }>;
};

export async function searchUsersAction(q: string): Promise<UserSearchResult> {
  try {
    await requirePermission("system.admins");
  } catch (e) {
    const err = authError(e);
    return { ok: false, error: err?.error ?? "操作失败" };
  }
  try {
    const users = await searchUsersByUsername(q.slice(0, 40), 8);
    return { ok: true, users };
  } catch (e) {
    console.error("[admin] searchUsers failed:", e);
    return { ok: false, error: "搜索失败，请稍后重试" };
  }
}
