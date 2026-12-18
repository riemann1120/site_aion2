/**
 * 找回密码 Server Actions（U3，/recover）。
 *
 * 流程（user_system.md §二「找回密码：邮箱/手机 + OTP → 新密码，全端会话失效」）：
 * 1. sendRecoverOtpAction(channel, email, countryCode, phone)
 *    → 归一身份（邮箱小写 / 手机 combinePhone）→ 查 auth_credential（user_key）
 *    → 存在才 sendOtp(target, "reset")；不存在也返回「已发送」防账号枚举
 *    （限流仍计数，防枚举刷接口）。
 * 2. resetPasswordAction(code, password, passwordConfirm)
 *    → verifyOtp(target, "reset") → ≥8 字符 + 两次一致 → hashPassword
 *    → 更新 auth_credential.password_hash → 全端会话失效（destroyAllSessionsOfUser）
 *    → 清当前 cookie（clearSessionCookie）。
 *
 * 安全：错误文案统一「验证码不正确或已过期」（不区分账号不存在 / 验证码错）。
 * 限流：OTP 发送（目标 + IP 双桶）/ 校验（目标桶）；规则单源 RATE_RULES。
 */

"use server";

import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { authCredential, userInfo } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { MOCK_CODE, isMockOtpProvider, sendOtp, verifyOtp } from "@/lib/auth/otp";
import { combinePhone } from "@/lib/auth/definitions";
import {
  clearSessionCookie,
  destroyAllSessionsOfUser,
} from "@/lib/auth/session";
import { RATE_RULES, rateLimit, rateLimitMessage } from "@/lib/auth/rate-limit";
import { getRequestMeta } from "@/lib/auth/request-meta";

export interface RecoverResult {
  ok: boolean;
  message: string;
  field?: "identity" | "code" | "password" | "passwordConfirm";
  /** 仅 mock 通道返回（演示模式固定码提示） */
  data?: { mockCode?: string };
}

export type RecoverChannel = "email" | "phone";

/** 归一身份：邮箱 → 小写；手机 → combinePhone（与注册/登录 user_key 同语义）。 */
function normalizeIdentity(
  channel: RecoverChannel,
  email: string,
  countryCode: string,
  phone: string,
): string {
  if (channel === "email") return email.trim().toLowerCase();
  return combinePhone(countryCode, phone);
}

/** 身份 → OTP target（"@" → email；"+" → phone）。 */
function otpTarget(key: string): { email?: string; phone?: string } {
  return key.includes("@") ? { email: key } : { phone: key };
}

/**
 * 发送找回验证码。
 * 账号不存在也返回 ok（防枚举）；但限流照常计数。
 */
export async function sendRecoverOtpAction(
  channel: RecoverChannel,
  email: string,
  countryCode: string,
  phone: string,
): Promise<RecoverResult> {
  const identity = normalizeIdentity(channel, email, countryCode, phone);
  if (!identity) {
    return { ok: false, field: "identity", message: "请输入邮箱或手机号" };
  }
  // 格式：邮箱含 @；手机以 + 开头（combinePhone 产出）
  if (channel === "email" && !identity.includes("@")) {
    return { ok: false, field: "identity", message: "邮箱格式不正确" };
  }
  if (channel === "phone" && !/^\+[1-9]\d{6,14}$/.test(identity)) {
    return { ok: false, field: "identity", message: "手机号格式不正确" };
  }

  const meta = await getRequestMeta();
  const ipKey = meta.ip ?? "unknown";
  const [byTarget, byIp] = await Promise.all([
    rateLimit({ ...RATE_RULES.otpSend, id: `recover:${identity}` }),
    rateLimit({ ...RATE_RULES.otpSendIp, id: ipKey }),
  ]);
  if (!byTarget.ok) {
    return { ok: false, field: "identity", message: rateLimitMessage(byTarget.retryAfter) };
  }
  if (!byIp.ok) {
    return { ok: false, field: "identity", message: rateLimitMessage(byIp.retryAfter) };
  }

  const cred = await db
    .select({ id: authCredential.id, status: authCredential.status })
    .from(authCredential)
    .where(eq(authCredential.userKey, identity))
    .limit(1);

  // 账号不存在 / 已禁用：不发送、不暴露（统一「已发送」提示，防枚举）
  if (cred.length > 0 && cred[0].status === "active") {
    const users = await db
      .select({ status: userInfo.status })
      .from(userInfo)
      .where(eq(userInfo.authId, cred[0].id))
      .limit(1);
    if (!users[0] || users[0].status === "active") {
      await sendOtp(otpTarget(identity), "reset");
    }
  }

  return {
    ok: true,
    message: isMockOtpProvider()
      ? `验证码已发送（演示模式固定码 ${MOCK_CODE}）`
      : "如果该账号存在，验证码已发送到对应的邮箱/手机",
    data: isMockOtpProvider() ? { mockCode: MOCK_CODE } : undefined,
  };
}

/**
 * 校验验证码 + 设置新密码（全端会话失效）。
 * 客户端只需传通道与身份（再次提交）+ code + password ×2；
 * 服务端重新归一身份后校验 OTP。
 */
export async function recoverPasswordAction(input: {
  channel: RecoverChannel;
  email?: string;
  countryCode?: string;
  phone?: string;
  code: string;
  password: string;
  passwordConfirm: string;
}): Promise<RecoverResult> {
  const identity = normalizeIdentity(
    input.channel,
    input.email ?? "",
    input.countryCode ?? "",
    input.phone ?? "",
  );
  if (!identity) {
    return { ok: false, field: "identity", message: "请输入邮箱或手机号" };
  }
  if (!/^\d{6}$/.test(input.code)) {
    return { ok: false, field: "code", message: "验证码为 6 位数字" };
  }
  if (input.password.length < 8) {
    return { ok: false, field: "password", message: "密码至少 8 个字符" };
  }
  if (input.password !== input.passwordConfirm) {
    return { ok: false, field: "passwordConfirm", message: "两次输入的密码不一致" };
  }

  const vf = await rateLimit({
    ...RATE_RULES.otpVerifyFail,
    id: `recover:${identity}`,
  });
  if (!vf.ok) {
    return { ok: false, field: "code", message: rateLimitMessage(vf.retryAfter) };
  }

  const ok = await verifyOtp(otpTarget(identity), "reset", input.code);
  if (!ok) {
    return { ok: false, field: "code", message: "验证码不正确或已过期" };
  }

  const cred = await db
    .select({ id: authCredential.id, status: authCredential.status })
    .from(authCredential)
    .where(eq(authCredential.userKey, identity))
    .limit(1);
  if (cred.length === 0) {
    return { ok: false, field: "code", message: "验证码不正确或已过期" };
  }
  if (cred[0].status !== "active") {
    return { ok: false, field: "identity", message: "账号已禁用，无法找回密码" };
  }
  const users = await db
    .select({ id: userInfo.id, status: userInfo.status })
    .from(userInfo)
    .where(eq(userInfo.authId, cred[0].id))
    .limit(1);
  if (users[0] && users[0].status !== "active") {
    return { ok: false, field: "identity", message: "账号已禁用，无法找回密码" };
  }

  await db
    .update(authCredential)
    .set({ passwordHash: hashPassword(input.password) })
    .where(eq(authCredential.id, cred[0].id));

  // 全端会话失效（user_system §二）：删 redis 所有该用户会话键 + 清当前 cookie
  if (users[0]) {
    try {
      await destroyAllSessionsOfUser(users[0].id);
    } catch (e) {
      console.error("[recover] destroyAllSessionsOfUser failed:", e);
    }
  }
  await clearSessionCookie();

  return { ok: true, message: "密码已重设，请使用新密码登录" };
}
