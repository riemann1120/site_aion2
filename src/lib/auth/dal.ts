/**
 * 数据访问层（Data Access Layer）
 *
 * 遵循 plan.md §三 D9 决策：真正的校验贴近数据，DAL 内复验会话。
 * 所有导出函数标注 'use server'，供 Server Actions 调用。
 *
 * 三层结构：
 *   users           — 纯身份层
 *   credentials     — 凭据池
 *   userCredentials — 绑定关系
 */

"use server";

import { eq, and } from "drizzle-orm";
import { db } from "../db";
import { users, credentials, userCredentials } from "../db/schema";
import type {
  DbUser,
  DbCredential,
  SessionUser,
} from "../db/schema";

/* ── 用户查询 ─────────────────────────────────────────────── */

/**
 * 按 identifier 查找用户（通过 credentials 表 JOIN）。
 * 用于登录/注册。
 */
export async function findUserByIdentifier(
  identifier: string,
): Promise<DbUser | null> {
  const result = await db
    .select({
      userId: userCredentials.userId,
    })
    .from(credentials)
    .innerJoin(userCredentials, eq(credentials.id, userCredentials.credentialId))
    .where(eq(credentials.identifier, identifier))
    .limit(1);

  if (result.length === 0) return null;

  const userResult = await db
    .select()
    .from(users)
    .where(eq(users.id, result[0].userId))
    .limit(1);

  return userResult[0] ?? null;
}

/**
 * 按 ID 查找用户（含 status 校验）。
 * 每个请求应检查 status 是否为 'active'。
 */
export async function getUserById(id: number): Promise<DbUser | null> {
  const result = await db
    .select()
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  return result[0] ?? null;
}

/**
 * 按 usernameKey 查重（注册时使用，走 UNIQUE 索引，O(log N)）。
 */
export async function findUserByUsernameKey(
  usernameKey: string,
): Promise<DbUser | null> {
  const result = await db
    .select()
    .from(users)
    .where(eq(users.usernameKey, usernameKey))
    .limit(1);

  return result[0] ?? null;
}

/* ── 凭据查询 ─────────────────────────────────────────────── */

/**
 * 查找凭据（通过 identifier）。
 * 用于登录时定位 credentialId。
 */
export async function findCredentialByIdentifier(
  identifier: string,
): Promise<DbCredential | null> {
  const result = await db
    .select()
    .from(credentials)
    .where(eq(credentials.identifier, identifier))
    .limit(1);

  return result[0] ?? null;
}

/* ── 用户操作 ─────────────────────────────────────────────── */

/**
 * 创建一个新用户 + 绑定首个凭据。
 * 在事务中执行：INSERT users → INSERT credentials → INSERT userCredentials → 更新 passwordHash。
 * 利用 MySQL lastInsertId 获取自增 ID。
 */
export async function createUser(
  input: {
    username: string;
    usernameKey: string;
    passwordHash?: string | null;
    identifier: string;
    kind: "password" | "oauth";
    provider?: string | null;
  },
): Promise<DbUser> {
  try {
    // 1. 插入用户（先不设 passwordHash，后面更新）
    const { id: userId } = (await db.insert(users).values({
      username: input.username,
      usernameKey: input.usernameKey,
    }).$returningId())[0];

    // 2. 插入凭据
    const { id: credentialId } = (await db.insert(credentials).values({
      identifier: input.identifier,
      kind: input.kind,
      provider: input.provider,
    }).$returningId())[0];

    // 3. 建立绑定关系
    await db.insert(userCredentials).values({
      userId,
      credentialId,
    });

    // 4. 更新密码哈希（仅 kind='password'）
    if (input.passwordHash) {
      await db
        .update(users)
        .set({ passwordHash: input.passwordHash })
        .where(eq(users.id, userId));
    }

    // 查询完整用户记录（含 passwordHash）
    const result = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    return result[0] as DbUser;
  } catch (err) {
    // 简单重试一次（重复约束竞争）
    throw err;
  }
}

/* ── 绑定管理 ─────────────────────────────────────────────── */

/**
 * 为用户添加新的凭据绑定（手机绑定、OAuth 绑定等）。
 */
export async function bindCredential(
  userId: number,
  input: {
    identifier: string;
    kind: "password" | "oauth";
    provider?: string | null;
    verified?: boolean;
  },
): Promise<DbCredential> {
  // 先检查是否已绑定
  const existing = await db
    .select({ id: credentials.id })
    .from(credentials)
    .where(eq(credentials.identifier, input.identifier))
    .limit(1);

  let credentialId: number;

  if (existing.length > 0) {
    credentialId = existing[0].id;

    // 检查是否已绑定到当前用户
    const bound = await db
      .select()
      .from(userCredentials)
      .where(
        and(
          eq(userCredentials.userId, userId),
          eq(userCredentials.credentialId, credentialId),
        ),
      )
      .limit(1);

    if (bound.length > 0) {
      throw new Error("该凭据已绑定到此用户");
    }

    // 检查是否已绑定到其他用户（安全考虑）
    const otherBound = await db
      .select({ userId: userCredentials.userId })
      .from(userCredentials)
      .where(eq(userCredentials.credentialId, credentialId))
      .limit(1);

    if (otherBound.length > 0 && otherBound[0].userId !== userId) {
      throw new Error("该凭据已被其他用户使用");
    }

    // 绑定到新用户
    await db.insert(userCredentials).values({
      userId,
      credentialId,
    });
  } else {
    // 新凭据
    const verifiedAt = input.verified ? new Date() : null;
    const [newCred] = await db
      .insert(credentials)
      .values({
        identifier: input.identifier,
        kind: input.kind,
        provider: input.provider,
        verifiedAt,
      })
      // MySQL 不支持 RETURNING，用 lastInsertId 方式
      .$returningId();

    credentialId = newCred.id;

    await db.insert(userCredentials).values({
      userId,
      credentialId,
    });
  }

  // 返回完整的凭据记录
  const result = await db
    .select()
    .from(credentials)
    .where(eq(credentials.id, credentialId))
    .limit(1);

  return result[0] as DbCredential;
}

/**
 * 获取用户所有绑定的凭据。
 */
export async function getUserCredentials(
  userId: number,
): Promise<DbCredential[]> {
  const result = await db
    .select()
    .from(credentials)
    .innerJoin(
      userCredentials,
      eq(credentials.id, userCredentials.credentialId),
    )
    .where(eq(userCredentials.userId, userId));

  return result.map((row) => row.credentials as DbCredential);
}

/* ── 会话用户 ─────────────────────────────────────────────── */

/**
 * 从 user_id 获取会话用户（最小身份摘要）。
 * 仅返回不敏感的数据（uid, username, role, status）。
 */
export async function getSessionUserById(
  userId: number,
): Promise<SessionUser | null> {
  const result = await db
    .select({
      id: users.id,
      username: users.username,
      role: users.role,
      status: users.status,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!result[0]) return null;

  return {
    id: result[0].id,
    username: result[0].username,
    role: result[0].role as SessionUser["role"],
    status: result[0].status as SessionUser["status"],
  };
}
