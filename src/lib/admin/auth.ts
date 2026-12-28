/**
 * 后台鉴权 — admin_system.md §4.3。
 *
 *   getAdminContext()     会话用户 → 白名单 active → 组 → 权限并集（React cache 单请求去重）
 *   requirePermission(p)  Server Action 用：无会话 / 无权限抛 AdminAuthError
 *   hasPermission(ctx, p) 页面/组件用
 *
 * 约定：
 *   - 白名单 admin_user 是唯一准入依据；user_info.role 不参与后台鉴权；
 *   - 用户状态由 getSessionUserId 校验（status='active'），白名单自身也须 status='active'；
 *   - 每次请求直查 DB（无跨请求缓存）→ 移除白名单 / 移出组下一次请求即失效。
 */

import { cache } from "react";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  adminGroup,
  adminGroupMember,
  adminGroupPermission,
  adminUser,
  userInfo,
} from "@/lib/db/schema";
import { getSessionUserId } from "@/lib/auth/session";
import {
  ALL_PERMISSIONS,
  isAdminPermission,
  type AdminPermission,
} from "./permissions";

export interface AdminContext {
  userId: number;
  username: string;
  /** 岗位 / 备注（admin_user.title） */
  title: string;
  isSuper: boolean;
  groups: Array<{ id: number; name: string; isSystem: boolean }>;
  permissions: ReadonlySet<AdminPermission>;
}

export class AdminAuthError extends Error {
  code: "UNAUTHENTICATED" | "FORBIDDEN";
  constructor(code: "UNAUTHENTICATED" | "FORBIDDEN") {
    super(code === "UNAUTHENTICATED" ? "未登录" : "无权限");
    this.code = code;
    this.name = "AdminAuthError";
  }
}

export const getAdminContext = cache(async (): Promise<AdminContext | null> => {
  try {
    const uid = await getSessionUserId();
    if (uid === null) return null;

    const rows = await db
      .select({
        userId: adminUser.userId,
        title: adminUser.title,
        status: adminUser.status,
        username: userInfo.username,
      })
      .from(adminUser)
      .innerJoin(userInfo, eq(adminUser.userId, userInfo.id))
      .where(eq(adminUser.userId, uid))
      .limit(1);
    const admin = rows[0];
    if (!admin || admin.status !== "active") return null;

    const groupRows = await db
      .select({
        id: adminGroup.id,
        name: adminGroup.name,
        isSystem: adminGroup.isSystem,
      })
      .from(adminGroupMember)
      .innerJoin(adminGroup, eq(adminGroupMember.groupId, adminGroup.id))
      .where(eq(adminGroupMember.userId, uid));
    const groups = groupRows.map((g) => ({
      id: g.id,
      name: g.name,
      isSystem: g.isSystem === 1,
    }));
    const isSuper = groups.some((g) => g.isSystem);

    let permissions: Set<AdminPermission>;
    if (isSuper) {
      permissions = new Set(ALL_PERMISSIONS);
    } else if (groups.length > 0) {
      const permRows = await db
        .select({ permission: adminGroupPermission.permission })
        .from(adminGroupPermission)
        .where(
          inArray(
            adminGroupPermission.groupId,
            groups.map((g) => g.id),
          ),
        );
      permissions = new Set(
        permRows
          .map((r) => r.permission)
          .filter((p): p is AdminPermission => isAdminPermission(p)),
      );
    } else {
      permissions = new Set();
    }

    return {
      userId: uid,
      username: admin.username,
      title: admin.title,
      isSuper,
      groups,
      permissions,
    };
  } catch (e) {
    console.error("[admin/auth] getAdminContext failed:", e);
    return null;
  }
});

export function hasPermission(
  ctx: AdminContext | null,
  permission: AdminPermission,
): boolean {
  if (!ctx) return false;
  return ctx.isSuper || ctx.permissions.has(permission);
}

/** Server Action 用：未登录 / 无权限抛 AdminAuthError */
export async function requirePermission(
  permission: AdminPermission,
): Promise<AdminContext> {
  const ctx = await getAdminContext();
  if (!ctx) throw new AdminAuthError("UNAUTHENTICATED");
  if (!hasPermission(ctx, permission)) throw new AdminAuthError("FORBIDDEN");
  return ctx;
}
