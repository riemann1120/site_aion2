/**
 * Redis 分桶限流（user_system.md §五；vblog_system.md S7）。
 *
 * 方案：Redis INCR + EXPIRE 固定窗口分桶。
 *   key = rl:{bucket}:{id}:{windowIndex}；首次 INCR 时 EXPIRE(ttl)；
 *   超限返回 ok:false + retryAfter（秒，剩余 TTL）。
 *
 * 容错：Redis 异常时放行（fail-open）并打 error 日志 —— 限流是防滥用层，
 * 不因 Redis 抖动阻断登录/发帖主流程；如需 fail-closed 改 catch 分支即可。
 *
 * 纯 ioredis 依赖（不 import next/headers），proxy.ts / smoke 均可复用。
 */

import { getRedis } from "./otp";

export type RateRule = {
  /** 桶名（rl:{bucket}:…） */
  bucket: string;
  /** 分桶键（IP / userId / email…） */
  id: string;
  /** 窗口内允许次数 */
  limit: number;
  /** 窗口秒数 */
  windowSec: number;
};

export type RateResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfter: number };

/**
 * 记一次并判定是否超限。
 * 先 INCR 再判（超限请求也计数，窗口自然拉长到下一次成功为止）；
 * INCR 返回 1 时设 EXPIRE（TTL 兜底：异常时键不永驻）。
 */
export async function rateLimit(rule: RateRule): Promise<RateResult> {
  const { bucket, id, limit, windowSec } = rule;
  const now = Date.now();
  const windowIndex = Math.floor(now / (windowSec * 1000));
  const key = `rl:${bucket}:${id}:${windowIndex}`;
  try {
    const r = getRedis();
    const n = await r.incr(key);
    if (n === 1) await r.expire(key, windowSec);
    if (n > limit) {
      const ttl = await r.ttl(key);
      return { ok: false, retryAfter: ttl > 0 ? ttl : windowSec };
    }
    return { ok: true, remaining: limit - n };
  } catch (e) {
    console.error("[rateLimit] redis error (fail-open):", e);
    return { ok: true, remaining: limit };
  }
}

/** 超限提示文案（中文，带剩余秒数）。 */
export function rateLimitMessage(retryAfter: number): string {
  const s = Math.max(1, Math.ceil(retryAfter));
  return s >= 60
    ? `操作过于频繁，请 ${Math.ceil(s / 60)} 分钟后再试`
    : `操作过于频繁，请 ${s} 秒后再试`;
}

/** 限流规则单源（bucket 名 + 阈值；actions / smoke 共用）。 */
export const RATE_RULES = {
  /** 登录尝试（按身份键）：10 分钟 10 次（成功/失败都计，防撞库） */
  loginFail: { bucket: "login", limit: 10, windowSec: 10 * 60 },
  /** 登录尝试（按 IP）：10 分钟 30 次 */
  loginFailIp: { bucket: "login-ip", limit: 30, windowSec: 10 * 60 },
  /** OTP 发送（按目标邮箱/手机）：10 分钟 5 次 */
  otpSend: { bucket: "otp", limit: 5, windowSec: 10 * 60 },
  /** OTP 发送（按 IP）：10 分钟 20 次 */
  otpSendIp: { bucket: "otp-ip", limit: 20, windowSec: 10 * 60 },
  /** OTP 校验失败（按目标）：10 分钟 10 次 */
  otpVerifyFail: { bucket: "otp-vf", limit: 10, windowSec: 10 * 60 },
  /** 发帖（按用户）：1 分钟 10 条 */
  weiboPost: { bucket: "weibo:post", limit: 10, windowSec: 60 },
  /** 评论（按用户）：1 分钟 20 条 */
  weiboComment: { bucket: "weibo:cmt", limit: 20, windowSec: 60 },
  /** 点赞（按用户）：1 分钟 30 次 */
  weiboLike: { bucket: "weibo:like", limit: 30, windowSec: 60 },
  /** 转发（按用户）：1 分钟 10 次 */
  weiboRepost: { bucket: "weibo:repost", limit: 10, windowSec: 60 },
  /** 关注/取关（按用户）：1 分钟 20 次 */
  weiboFollow: { bucket: "weibo:follow", limit: 20, windowSec: 60 },
  /** 搜索（按 IP）：1 分钟 60 次（LIKE %q% 无索引，防扫表） */
  search: { bucket: "search", limit: 60, windowSec: 60 },
  /** 用户名预检（按用户）：1 分钟 30 次 */
  usernameCheck: { bucket: "uname", limit: 30, windowSec: 60 },
  /** 安全邮箱 OTP（按用户）：10 分钟 5 次（任意邮箱可发，防被当邮件炮台） */
  securityEmailOtp: { bucket: "sec-email-otp", limit: 5, windowSec: 10 * 60 },
} as const satisfies Record<string, { bucket: string; limit: number; windowSec: number }>;
