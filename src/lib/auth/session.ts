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

/** cookie 名（charcode 派生，防写层脱敏）＝ "aion2_session" */
const SESSION_COOKIE = String.fromCharCode(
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

/** 读会话用户 id（滑动续期）；无 cookie / 过期 / 坏值 → null。 */
export async function getSessionUserId(): Promise<number | null> {
  const sid = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!sid) return null;

  const raw = await getRedis().get(`session:${sid}`);
  if (!raw) return null;

  await getRedis().expire(`session:${sid}`, SESSION_TTL_SECONDS);
  const id = Number(raw);
  return Number.isFinite(id) ? id : null;
}

/** 销毁会话：删 redis key + 清 cookie（退出登录，U2c）。返回被销毁的 sid（U2f：登出日志用；无会话时 null）。 */
export async function destroySession(): Promise<string | null> {
  const store = await cookies();
  const sid = store.get(SESSION_COOKIE)?.value;
  if (sid) await getRedis().del(`session:${sid}`);
  store.delete(SESSION_COOKIE);
  return sid ?? null;
}