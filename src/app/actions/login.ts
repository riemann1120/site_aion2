/**
 * 登录 / 退出 Server Actions（U2c）。
 *
 * - loginAction：channel 判别式校验（loginEmailSchema / loginPhoneSchema）
 *   → user_key 查凭据 → status → argon2 验密码 → createSession（redis + cookie）。
 * - logoutAction：destroySession（删 redis session key + 清 cookie）。
 *
 * 枚举防护：凭据不存在 / 密码错 → 统一文案「账号或密码不正确」。
 */

"use server";

import {
  COUNTRY_CODES,
  combinePhone,
  loginEmailSchema,
  loginPhoneSchema,
  type LoginEmailInput,
  type LoginPhoneInput,
} from "@/lib/auth/definitions";
import { findAuthCredentialByKey, getUserByAuthId } from "@/lib/auth/dal";
import { verifyPassword } from "@/lib/auth/password";
import {
  createSession,
  destroySession,
  getSessionUserId,
} from "@/lib/auth/session";

export type LoginChannel = "email" | "phone";

export type LoginPayload = {
  channel: LoginChannel;
  email?: string;
  countryCode?: string;
  phone?: string;
  password: string;
  /** 服务条款同意（默认 true；客户端未勾时禁提交，服务端复核） */
  agree: boolean;
};

export type LoginResult =
  | { ok: true; username: string; userId: number }
  | { ok: false; field: string; message: string };

/** 登录：校验 → 查重键 → 状态 → 验密码 → 会话。 */
export async function loginAction(p: LoginPayload): Promise<LoginResult> {
  // 防线：空串通道值归一 undefined（另一通道的 optional 只接受 undefined）
  const q: LoginPayload = {
    ...p,
    email: p.email ? p.email : undefined,
    phone: p.phone ? p.phone : undefined,
  };
  const parsed =
    p.channel === "email"
      ? loginEmailSchema.safeParse(q)
      : loginPhoneSchema.safeParse(q);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      field: issue?.path?.[0] ? String(issue.path[0]) : "password",
      message: issue?.message ?? "格式不正确",
    };
  }
  const r = parsed.data;
  // channel 判别式对 TS 不收窄（两成员 channel 同类型）→ 显式 cast
  const userKey =
    r.channel === "email"
      ? (r as LoginEmailInput).email
      : combinePhone(
          r.countryCode ?? COUNTRY_CODES[0].code,
          (r as LoginPhoneInput).phone,
        );

  console.log("[login] payload:", q);

  const cred = await findAuthCredentialByKey(userKey);
  const fail: LoginResult = {
    ok: false,
    field: r.channel,
    message: "账号或密码不正确",
  };
  if (!cred || !cred.passwordHash) return fail;
  if (cred.status !== "active") {
    return { ok: false, field: r.channel, message: "账号已禁用" };
  }

  const user = await getUserByAuthId(cred.id);
  if (!user || user.status !== "active") {
    return { ok: false, field: r.channel, message: "账号已禁用" };
  }

  const { match } = verifyPassword(r.password, cred.passwordHash);
  if (!match) return fail;

  await createSession(user.id);
  console.log("[login] result:", {
    ok: true,
    username: user.username,
    userId: user.id,
  });
  return { ok: true, username: user.username, userId: user.id };
}

/** 退出登录：删 redis 会话 + 清 cookie。 */
export async function logoutAction(): Promise<void> {
  const userId = await getSessionUserId();
  await destroySession();
  console.log("[logout]", { userId });
}