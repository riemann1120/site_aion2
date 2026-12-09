/**
 * 注册 Server Actions（U2a 邮箱线）。
 *
 * sendSignupOtpAction — 发验证码（mock 固定码）。
 * signupAction — 校验 → 查重（邮箱/用户名）→ OTP → hash → 建用户 → session。
 *
 * 用户名由邮箱前缀派生（definitions.usernameFromEmail，字段以后独立）。
 */

"use server";

import {
  emailSchema,
  signupEmailSchema,
  usernameFromEmail,
} from "@/lib/auth/definitions";
import {
  createUserRecord,
  findAuthCredentialByKey,
  findUserByUsername,
} from "@/lib/auth/dal";
import { MOCK_CODE, sendOtp, verifyOtp } from "@/lib/auth/otp";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";

export type SignupResult =
  | { ok: true; username: string; userId: number }
  | { ok: false; field?: string; message: string };

export type SendOtpResult = { ok: boolean; message: string };

/** 发注册验证码（U2a mock：固定码写 Redis + stdout）。 */
export async function sendSignupOtpAction(
  email: string,
): Promise<SendOtpResult> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "邮箱格式不正确",
    };
  }

  console.log("[signup] sendOtp →", { email });
  await sendOtp({ email }, "register");
  return { ok: true, message: `已发送（mock 固定码 ${MOCK_CODE}）` };
}

/** 注册（邮箱线）全链：校验 → 查重 → OTP → hash → 建用户 → session。 */
export async function signupAction(input: {
  email: string;
  code: string;
  password: string;
  passwordConfirm: string;
}): Promise<SignupResult> {
  const username = usernameFromEmail(input.email);
  const parsed = signupEmailSchema.safeParse({ username, ...input });

  // debug：输出提交数据（规则 6）
  console.log("[signup] payload:", {
    email: input.email,
    username,
    code: input.code,
    password: input.password,
    passwordConfirm: input.passwordConfirm,
  });

  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      field: typeof issue?.path[0] === "string" ? issue.path[0] : undefined,
      message: issue?.message ?? "校验失败",
    };
  }

  // 查重：邮箱凭据（user_key UNIQUE）
  const emailDup = await findAuthCredentialByKey(input.email);
  if (emailDup) {
    return { ok: false, field: "email", message: "该邮箱已注册" };
  }

  // 查重：用户名（display name）
  const nameDup = await findUserByUsername(username);
  if (nameDup) {
    return { ok: false, field: "username", message: "该用户名已被占用" };
  }

  // OTP（mock 固定码）
  const codeOk = await verifyOtp({ email: input.email }, "register", input.code);
  if (!codeOk) {
    return { ok: false, field: "code", message: "验证码不正确" };
  }

  const passwordHash = await hashPassword(input.password);
  const { authId, userId } = await createUserRecord({
    userKey: input.email,
    userType: "email",
    provider: "local",
    passwordHash,
    username,
  });

  await createSession(userId);

  console.log("[signup] result:", { ok: true, username, userId, authId });
  return { ok: true, username, userId };
}