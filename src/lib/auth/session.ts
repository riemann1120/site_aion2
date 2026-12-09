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

const SESSION_COOKIE = "***";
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