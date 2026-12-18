/**
 * 注册 Server Actions（U2a 邮箱线 + U2b 手机线，双通道单 action）。
 *
 * sendSignupOtpAction — 发验证码（mock 固定码；投递通道按 channel 后接）。
 * signupAction — 校验 → 查重 → OTP → hash → 建用户 → session → 登录日志（U2f）。
 *
 * channel 判别式："email" | "phone"。
 * username：邮箱全文（usernameFromEmail）/ 区号+号码数字（usernameFromPhone）。
 * user_key：邮箱原样 / 手机 +区号号码（PHONE_RE 单源）。
 */

"use server";

import {
  COUNTRY_CODES,
  combinePhone,
  emailSchema,
  phoneSchema,
  signupEmailSchema,
  signupPhoneSchema,
  usernameFromEmail,
  usernameFromPhone,
} from "@/lib/auth/definitions";
import {
  createUserRecord,
  findAuthCredentialByKey,
  findUserByUsername,
  recordLoginSuccess,
} from "@/lib/auth/dal";
import { MOCK_CODE, isMockOtpProvider, sendOtp, verifyOtp } from "@/lib/auth/otp";
import { hashPassword } from "@/lib/auth/password";
import { getRequestMeta } from "@/lib/auth/request-meta";
import { RATE_RULES, rateLimit, rateLimitMessage } from "@/lib/auth/rate-limit";
import { createSession } from "@/lib/auth/session";

export type SignupChannel = "email" | "phone";

export type SignupPayload = {
  channel: SignupChannel;
  email?: string;
  countryCode?: string;
  phone?: string;
  code: string;
  password: string;
  passwordConfirm: string;
};

export type SignupResult =
  | { ok: true; username: string; userId: number }
  | { ok: false; field?: string; message: string };

export type SendOtpResult = { ok: boolean; message: string };

type Resolved = {
  /** user_key：邮箱原样 / 手机 +区号号码 */
  key: string;
  username: string;
  userType: "email" | "phone";
  /** OTP target（sendOtp / verifyOtp 单源） */
  target: { email?: string; phone?: string };
};

type ResolveFail = { error: string; field: "email" | "phone" };

/** 通道归一：邮箱/手机字段校验 + key / username / target 派生。 */
function resolve(p: SignupPayload): Resolved | ResolveFail {
  if (p.channel === "email") {
    const email = p.email ?? "";
    const chk = emailSchema.safeParse(email);
    if (!chk.success) {
      return { error: chk.error.issues[0]?.message ?? "邮箱格式不正确", field: "email" };
    }
    return {
      key: email,
      username: usernameFromEmail(email),
      userType: "email",
      target: { email },
    };
  }

  const cc = p.countryCode ?? COUNTRY_CODES[0].code;
  const key = combinePhone(cc, p.phone ?? "");
  const chk = phoneSchema.safeParse(key);
  if (!chk.success) {
    return {
      error: chk.error.issues[0]?.message ?? "手机号格式不正确（含国家码）",
      field: "phone",
    };
  }
  return {
    key,
    username: usernameFromPhone(cc, p.phone ?? ""),
    userType: "phone",
    target: { phone: key },
  };
}

/** OTP 目标分桶键（与 otp.ts normalizeTarget 同语义：邮箱小写 / 手机原样）。 */
function otpTargetKey(t: { email?: string; phone?: string }): string {
  return t.email ? t.email.toLowerCase() : (t.phone ?? "");
}

/**
 * 发注册验证码（U2a/U2b mock：固定码写 Redis + stdout）。
 * 限流：按目标 10 分钟 5 次 + 按 IP 10 分钟 20 次（RATE_RULES.otpSend / otpSendIp）。
 * 固定码仅在 mock 通道回显（便于开发联调）；真实通道不回显。
 */
export async function sendSignupOtpAction(p: SignupPayload): Promise<SendOtpResult> {
  const r = resolve(p);
  if ("error" in r) return { ok: false, message: r.error };

  const meta = await getRequestMeta();
  const [byTarget, byIp] = await Promise.all([
    rateLimit({ ...RATE_RULES.otpSend, id: otpTargetKey(r.target) }),
    rateLimit({ ...RATE_RULES.otpSendIp, id: meta.ip ?? "unknown" }),
  ]);
  if (!byTarget.ok) return { ok: false, message: rateLimitMessage(byTarget.retryAfter) };
  if (!byIp.ok) return { ok: false, message: rateLimitMessage(byIp.retryAfter) };

  await sendOtp(r.target, "register");
  return {
    ok: true,
    message: isMockOtpProvider()
      ? `已发送（mock 固定码 ${MOCK_CODE}）`
      : "验证码已发送",
  };
}

/** 注册全链（双通道）：校验 → 查重 → OTP → hash → 建用户 → session。 */
export async function signupAction(p: SignupPayload): Promise<SignupResult> {
  const r = resolve(p);
  if ("error" in r) return { ok: false, field: r.field, message: r.error };

  const schema = p.channel === "email" ? signupEmailSchema : signupPhoneSchema;
  const parsed = schema.safeParse({
    username: r.username,
    code: p.code,
    password: p.password,
    passwordConfirm: p.passwordConfirm,
    ...(p.channel === "email" ? { email: r.key } : { phone: r.key }),
  });

  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      field: typeof issue?.path[0] === "string" ? issue.path[0] : undefined,
      message: issue?.message ?? "校验失败",
    };
  }

  // 查重：user_key（UNIQUE）
  const keyDup = await findAuthCredentialByKey(r.key);
  if (keyDup) {
    return {
      ok: false,
      field: r.userType,
      message: r.userType === "email" ? "该邮箱已注册" : "该手机号已注册",
    };
  }

  // 查重：用户名（display name）
  const nameDup = await findUserByUsername(r.username);
  if (nameDup) {
    return { ok: false, field: "username", message: "该用户名已被占用" };
  }

  // OTP 校验失败限流（按目标 10 分钟 10 次；防 6 位码暴力枚举）
  const vf = await rateLimit({
    ...RATE_RULES.otpVerifyFail,
    id: `register:${otpTargetKey(r.target)}`,
  });
  if (!vf.ok) {
    return { ok: false, field: "code", message: rateLimitMessage(vf.retryAfter) };
  }
  const codeOk = await verifyOtp(r.target, "register", p.code);
  if (!codeOk) {
    return { ok: false, field: "code", message: "验证码不正确" };
  }

  // U2f：注册快照（IP / 客户端信息）随建用户落 user_info
  const meta = await getRequestMeta();
  const passwordHash = await hashPassword(p.password);
  const { authId, userId } = await createUserRecord({
    userKey: r.key,
    userType: r.userType,
    provider: "local",
    passwordHash,
    username: r.username,
    registerIp: meta.ip,
    clientInfo: meta.userAgent,
  });

  // 注册即登录：同口径记一条登录日志（U2f；best-effort）
  const sid = await createSession(userId);
  try {
    await recordLoginSuccess({
      authId,
      userId,
      sessionKey: sid,
      ip: meta.ip,
      userAgent: meta.userAgent,
      source: meta.source,
    });
  } catch (e) {
    console.error("[signup] recordLoginSuccess failed:", e);
  }

  return { ok: true, username: r.username, userId };
}