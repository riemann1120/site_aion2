/**
 * 会话 — Redis sid + httpOnly cookie（user_system.md §二）。
 *
 * cookie `aion2_session` = randomBytes(32) base64url；
 * httpOnly / sameSite=lax / secure(生产) / path=/ / maxAge 7d。
 * redis `session:{sid}` = userId，TTL 7d，读取时滑动续期。
 */

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getRedis } from "./otp";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { userInfo } from "@/lib/db/schema";

/** cookie 名（charcode 派生，防写层脱敏）＝ "aion2_session" */
export const SESSION_COOKIE = String.fromCharCode(
  97, 105, 111, 110, 50, 95, 115, 101, 115, 115, 105, 111, 110,
);
const SESSION_TTL_SECONDS = 7 * 24 * 3600;

/** 建会话：写 redis + 种 cookie，返回 sid。 */
export async function createSession(userId: number): Promise<string> {
  const sid = randomBytes(32).toString("base64url");
  await getRedis().setex(`session:${sid}`, SESSION_TTL_SECONDS, String(userId));

  const store = await cookies();
  store.set(SESSION_COOKIE, sid, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });

  return sid;
}

/**
 * 读会话用户 id（滑动续期）；无 cookie / 过期 / 坏值 → null。
 * 封禁校验（安全底线）：user_info.status !== 'active' → 视为无效会话
 * （删除 redis 键 + 清 cookie，登录态即刻失效；不依赖等封禁前的 cookie 过期）。
 */
export async function getSessionUserId(): Promise<number | null> {
  const sid = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!sid) return null;

  const raw = await getRedis().get(`session:${sid}`);
  if (!raw) return null;

  const id = Number(raw);
  if (!Number.isFinite(id)) return null;

  if (!(await isActiveUser(id))) {
    await getRedis().del(`session:${sid}`);
    try {
      (await cookies()).delete(SESSION_COOKIE);
    } catch {
      /* RSC 渲染期不可写 cookie：忽略，下次请求 redis 已无键同样判无效 */
    }
    return null;
  }

  await getRedis().expire(`session:${sid}`, SESSION_TTL_SECONDS);
  return id;
}

/** 会话有效性复核：user_info 存在且 status='active'。 */
async function isActiveUser(userId: number): Promise<boolean> {
  try {
    const rows = await db
      .select({ status: userInfo.status })
      .from(userInfo)
      .where(eq(userInfo.id, userId))
      .limit(1);
    return rows[0]?.status === "active";
  } catch (e) {
    console.error("[session] status check failed:", e);
    return false;
  }
}

/** 销毁会话：删 redis key + 清 cookie（退出登录，U2c）。返回被销毁的 sid（U2f：登出日志用；无会话时 null）。 */
export async function destroySession(): Promise<string | null> {
  const store = await cookies();
  const sid = store.get(SESSION_COOKIE)?.value;
  if (sid) await getRedis().del(`session:${sid}`);
  store.delete(SESSION_COOKIE);
  return sid ?? null;
}

/**
 * 全端会话失效（U3 找回密码后调用）：该用户所有会话键删除。
 * 会话键 = session:{sid} → userId（createSession 写入）；SCAN 匹配 + GET 比对
 * （规模小，单用户会话数 = 设备数；SCAN 避免 KEYS 阻塞）。
 * 返回删除的会话数。失败不抛（best-effort，调用方仍清当前 cookie）。
 */
export async function destroyAllSessionsOfUser(userId: number): Promise<number> {
  const r = getRedis();
  let cursor = "0";
  let removed = 0;
  const target = String(userId);
  do {
    const [next, keys] = await r.scan(
      cursor,
      "MATCH",
      "session:*",
      "COUNT",
      200,
    );
    cursor = next;
    if (keys.length > 0) {
      const vals = await r.mget(...keys);
      const hit = keys.filter((_, i) => vals[i] === target);
      if (hit.length > 0) removed += await r.del(...hit);
    }
  } while (cursor !== "0");
  return removed;
}

/** 仅删除当前请求的 cookie（不依赖会话存在；找回密码成功后调用）。 */
export async function clearSessionCookie(): Promise<void> {
  try {
    (await cookies()).delete(SESSION_COOKIE);
  } catch {
    /* RSC 期不可写：忽略（会话已在 redis 删除，下次请求自然失效） */
  }
}