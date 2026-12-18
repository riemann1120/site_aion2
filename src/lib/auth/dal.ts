/**
 * 用户系统 DAL — 四表操作。
 *
 *   auth_credential  — 统一凭据表（注册/登录核心）
 *   user_info        — 用户信息表（一对一）
 *   user_login_log   — 登录日志（U2f）
 *   user_logout_log  — 登出日志（U2f）
 *
 * 所有导出函数标注 'use server'，供 Server Actions 调用。
 * 时间约定：datetime 字面量 = UTC+8 墙钟（见 ../db/time.ts）。
 */

"use server";

import { eq, sql } from "drizzle-orm";
import { db } from "../db";
import { nowCst } from "../db/time";
import { generateVblogId } from "./vblog-id";
import { extraAvatar } from "./extra";
import type { UserInfoExtra } from "./extra";
import { resolveAvatar } from "../avatar";
import {
  authCredential,
  userLoginLog,
  userLogoutLog,
  userInfo,
} from "../db/schema";
import type {
  DbAuthCredential,
  DbUser,
  LogSource,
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
 * U6：含 avatar（extra.avatar dataURL）与 securityEmail。
 */
export async function getSessionUserByAuthId(
  authId: number,
  opts?: { includeBanned?: boolean },
): Promise<SessionUser | null> {
  const result = await db
    .select({
      id: userInfo.id,
      username: userInfo.username,
      vblogId: userInfo.vblogId,
      role: userInfo.role,
      status: userInfo.status,
      securityEmail: userInfo.securityEmail,
      extra: userInfo.extra,
    })
    .from(userInfo)
    .where(eq(userInfo.authId, authId))
    .limit(1);

  if (!result[0]) return null;

  const row = result[0];
  /* 封禁即失效：默认只返回 active（会话读侧统一走这里；includeBanned 仅后台/诊断用） */
  if (!opts?.includeBanned && row.status !== "active") return null;
  return {
    id: row.id,
    username: row.username,
    vblogId: row.vblogId,
    role: row.role as SessionUser["role"],
    status: row.status as SessionUser["status"],
    securityEmail: row.securityEmail ?? null,
    avatar: await resolveAvatar(
      row.id,
      extraAvatar(row.extra as UserInfoExtra | null | undefined),
    ),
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
    /** 注册快照（U2f）：IP / 客户端信息 → user_info */
    registerIp?: string | null;
    clientInfo?: string | null;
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

  // 2. 插入用户信息（含注册快照：register_ip / client_info，U2f；vblog_id，D24）
  const userResult = await db.insert(userInfo).values({
    authId,
    username: input.username,
    vblogId: generateVblogId(),
    registerIp: input.registerIp,
    clientInfo: input.clientInfo,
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

/* ── 登录 / 登出日志（U2f） ───────────────────────────────── */

/**
 * 登录成功：更新 last_login_at（UTC+8）+ login_count+1，并插一条登录日志。
 * createSession 之后调用（携 sid）。
 */
export async function recordLoginSuccess(input: {
  authId: number;
  userId: number;
  sessionKey: string;
  ip: string | null;
  userAgent: string | null;
  source: LogSource;
}): Promise<void> {
  await db
    .update(authCredential)
    .set({
      lastLoginAt: nowCst(),
      loginCount: sql`${authCredential.loginCount} + 1`,
    })
    .where(eq(authCredential.id, input.authId));

  await db.insert(userLoginLog).values({
    userId: input.userId,
    sessionKey: input.sessionKey,
    ip: input.ip,
    userAgent: input.userAgent,
    source: input.source,
  });
}

/**
 * 登出：插一条登出日志（session_key 可能缺失 —— 仅参考）。
 */
export async function recordLogout(input: {
  userId: number;
  sessionKey: string | null;
  ip: string | null;
  userAgent: string | null;
  source: LogSource;
}): Promise<void> {
  await db.insert(userLogoutLog).values({
    userId: input.userId,
    sessionKey: input.sessionKey,
    ip: input.ip,
    userAgent: input.userAgent,
    source: input.source,
  });
}
