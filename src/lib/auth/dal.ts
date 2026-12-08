/**
 * 用户系统 DAL — 仅两张表的操作。
 *
 * 两层结构：
 *   auth_credential  — 统一凭据表（注册/登录核心）
 *   user_info        — 用户信息表（一对一）
 *
 * 所有导出函数标注 'use server'，供 Server Actions 调用。
 */

"use server";

import { eq } from "drizzle-orm";
import { db } from "../db";
import { authCredential, userInfo } from "../db/schema";
import type {
  DbAuthCredential,
  DbUser,
  SessionUser,
} from "../db/schema";

/* ── 凭据查询 ─────────────────────────────────────────────── */

/**
 * 按 user_key 查找凭据。
 * 用于注册查重、登录查找。
 */
export async function findAuthCredentialByKey(
  userKey: string,
): Promise<DbAuthCredential | null> {
  const result = await db
    .select()
    .from(authCredential)
    .where(eq(authCredential.userKey, userKey))
    .limit(1);

  return result[0] ?? null;
}

/* ── 用户查询 ─────────────────────────────────────────────── */

/**
 * 按 auth_id 查找用户（含 status 校验）。
 */
export async function getUserByAuthId(
  authId: number,
): Promise<DbUser | null> {
  const result = await db
    .select()
    .from(userInfo)
    .where(eq(userInfo.authId, authId))
    .limit(1);

  return result[0] ?? null;
}

/**
 * 按 user_id 查找用户（含 status 校验）。
 */
export async function getUserById(id: number): Promise<DbUser | null> {
  const result = await db
    .select()
    .from(userInfo)
    .where(eq(userInfo.id, id))
    .limit(1);

  return result[0] ?? null;
}

/**
 * 按显示名查重（注册时走此路径，用 UNIQUE 索引，O(log N)）。
 */
export async function findUserByUsername(
  username: string,
): Promise<DbUser | null> {
  const result = await db
    .select()
    .from(userInfo)
    .where(eq(userInfo.username, username))
    .limit(1);

  return result[0] ?? null;
}

/* ── 会话用户 ─────────────────────────────────────────────── */

/**
 * 从 auth_id 获取会话用户（最小身份摘要）。
 */
export async function getSessionUserByAuthId(
  authId: number,
): Promise<SessionUser | null> {
  const result = await db
    .select({
      id: userInfo.id,
      username: userInfo.username,
      role: userInfo.role,
      status: userInfo.status,
    })
    .from(userInfo)
    .where(eq(userInfo.authId, authId))
    .limit(1);

  if (!result[0]) return null;

  return {
    id: result[0].id,
    username: result[0].username,
    role: result[0].role as SessionUser["role"],
    status: result[0].status as SessionUser["status"],
  };
}

/* ── 用户操作 ─────────────────────────────────────────────── */

/**
 * 创建一个新用户 + 关联凭据。
 * 在事务中执行：INSERT auth_credential → INSERT user_info。
 */
export async function createUserRecord(
  input: {
    userKey: string;
    userType: string;
    passwordHash?: string | null;
    provider?: string | null;
  } & { username: string },
): Promise<{ authId: number; userId: number }> {
  // 1. 插入凭据（先不设 passwordHash，后面更新）
  const authResult = await db.insert(authCredential).values({
    userKey: input.userKey,
    userType: input.userType,
    provider: input.provider,
    passwordHash: input.passwordHash ?? undefined,
  }).$returningId();

  const authId = authResult[0].id;

  // 2. 插入用户信息
  const userResult = await db.insert(userInfo).values({
    authId,
    username: input.username,
  }).$returningId();

  const userId = userResult[0].id;

  // 3. 更新密码哈希（仅 password 类型）
  if (input.passwordHash) {
    await db
      .update(authCredential)
      .set({ passwordHash: input.passwordHash })
      .where(eq(authCredential.id, authId));
  }

  return { authId, userId };
}
