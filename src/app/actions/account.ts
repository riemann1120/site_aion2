/**
 * 用户中心 Server Actions（U6）：头像 / 用户名 / 密码重设（OTP）/ 安全邮箱。
 *
 * - setAvatarAction(dataUrl)：avatar dataURL（≤2MB，client FileReader，weibo/upload.ts 同源校验）
 *   → user_info.extra.avatar（JSON patch）→ revalidate。
 * - checkUsernameAction(name)：重名检查（归一 trim → 查 user_info.username）。
 * - setUsernameAction(name)：校验（2–20；中/英/数/_/-，USERNAME_RE 同 definitions）
 *   → ER_DUP_ENTRY 兜底 → revalidate。
 * - sendResetOtpAction()：登录身份（auth_credential.user_key：邮箱/手机）→ sendOtp reset。
 * - resetPasswordAction(code, password)：verifyOtp reset → hashPassword → 落库。
 * - setSecurityEmailAction(email)：归一（emailSchema；空串清除）→ user_info.security_email。
 *
 * 登录态：getSessionUserId（cookie 会话）；未登录 → NOT_LOGGED_IN。
 * 结果形状：{ ok, message, field?, data? }（与 signup/login action 同风格）。
 */

"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { authCredential, userInfo } from "@/lib/db/schema";
import { getSessionUserId } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { sendOtp, verifyOtp, isMockOtpProvider } from "@/lib/auth/otp";
import { RATE_RULES, rateLimit, rateLimitMessage } from "@/lib/auth/rate-limit";
import { emailSchema } from "@/lib/auth/definitions";
import { extraAvatar, type UserInfoExtra } from "@/lib/auth/extra";
import { resolveAvatar, saveAvatarFromDataUrl } from "@/lib/avatar";
import {
  AVATAR_MAX_BYTES,
  AVATAR_MIME,
  USERNAME_MAX,
  USERNAME_MIN,
} from "@/lib/auth/constants";

/* ── 结果形状 ───────────────────────────────────────────── */

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  field?: string;
  data?: T;
}

const NOT_LOGGED_IN = {
  ok: false,
  field: "session",
  message: "登录已失效，请重新登录",
};

/* ── 内部工具 ───────────────────────────────────────────── */

async function currentUserRow() {
  const uid = await getSessionUserId();
  if (uid === null) return null;
  const rows = await db
    .select()
    .from(userInfo)
    .where(eq(userInfo.id, uid))
    .limit(1);
  return rows[0] ?? null;
}

/** revalidate：Nav（全部登录态页）+ /u/<vblogId>。 */
function revalidateUser(row: { vblogId: string }): void {
  revalidatePath("/");
  revalidatePath("/weibo");
  revalidatePath("/search");
  revalidatePath("/u", "layout");
  revalidatePath(`/u/${row.vblogId}`);
}

/**
 * OTP 目标：user_key 形态（signup.ts resolve 同语义）——
 * "@" → email；"+"_数字 → phone；其余（理论不出现）→ email 兜底。
 */
function otpTargetFromUserKey(
  userKey: string,
): { email?: string; phone?: string } {
  if (userKey.includes("@")) return { email: userKey };
  if (userKey.startsWith("+")) return { phone: userKey };
  return { email: userKey };
}

/* ── 1. 头像 ────────────────────────────────────────────── */

/**
 * 头像上传（client FileReader → dataURL，与 weibo/upload.ts 同源）。
 * MIME ∈ AVATAR_MIME；原始字节 ≤ AVATAR_MAX_BYTES（dataURL 反推）。
 * 存盘：sharp 压成 ≤128px WebP → public/uploads/avatars/<id>.webp；
 * 存 user_info.extra.avatar = 静态 URL（JSON patch，保 bio 等其它键）。
 * （不再是 base64 dataURL：避免 Feed 里每条帖子/评论重复内联几十 KB → 页面膨胀）
 */
export async function setAvatarAction(
  dataUrl: string,
): Promise<ActionResult<{ avatar: string }>> {
  const row = await currentUserRow();
  if (!row) return NOT_LOGGED_IN;

  const av = decodeAvatarDataUrl(dataUrl);
  if (!av.ok) return { ok: false, field: "avatar", message: av.message };

  const url = await saveAvatarFromDataUrl(row.id, av.dataUrl);
  if (!url) {
    return { ok: false, field: "avatar", message: "头像处理失败，请换一张图片" };
  }

  const extra = (row.extra ?? {}) as UserInfoExtra;
  extra.avatar = url;

  await db
    .update(userInfo)
    .set({ extra })
    .where(eq(userInfo.id, row.id));

  revalidateUser(row);
  return { ok: true, message: "头像已更新", data: { avatar: url } };
}

/** dataURL → 原始字节（≤ AVATAR_MAX_BYTES；与 lib/weibo/upload.ts 同语义）。 */
function decodeAvatarDataUrl(
  dataUrl: string,
):
  | { ok: true; dataUrl: string; bytes: number }
  | { ok: false; message: string } {
  const m = /^data:([\w\/+.-]+);base64,([\s\S]+)$/.exec(dataUrl);
  if (!m) return { ok: false, message: "图片格式不正确" };
  const [, mime, b64] = m;
  if (!AVATAR_MIME.includes(mime as (typeof AVATAR_MIME)[number])) {
    return {
      ok: false,
      message: `不支持的图片格式（${AVATAR_MIME.join(" / ")}）`,
    };
  }
  const bytes = Math.floor((b64.length * 3) / 4);
  if (bytes > AVATAR_MAX_BYTES) {
    return {
      ok: false,
      message: `头像最大 ${Math.round(AVATAR_MAX_BYTES / 1024)}KB`,
    };
  }
  return { ok: true, dataUrl, bytes };
}

/* ── 2. 用户名 ──────────────────────────────────────────── */

const USERNAME_RE = /^[\p{L}\p{N}_-]+$/u;

/** 用户名重名检查（客户端失焦调用；与当前同名 → available）。 */
export async function checkUsernameAction(
  username: string,
): Promise<ActionResult<{ available: boolean }>> {
  const row = await currentUserRow();
  if (!row) return NOT_LOGGED_IN;

  const rl = await rateLimit({
    ...RATE_RULES.usernameCheck,
    id: String(row.id),
  });
  if (!rl.ok) {
    return { ok: false, field: "username", message: rateLimitMessage(rl.retryAfter) };
  }

  const name = username.trim();
  if (!name) return { ok: false, field: "username", message: "用户名不能为空" };
  if (name === row.username) {
    return { ok: true, message: "当前用户名", data: { available: true } };
  }

  const rows = await db
    .select({ id: userInfo.id })
    .from(userInfo)
    .where(eq(userInfo.username, name))
    .limit(1);
  const available = rows.length === 0;
  return {
    ok: true,
    message: available ? "可用" : "已被占用",
    data: { available },
  };
}

/**
 * 设置用户名（2–20；中/英/数/_/-，USERNAME_RE 同 definitions）。
 * 重名 → ER_DUP_ENTRY 兜底（无唯一索引时先查后写）。
 */
export async function setUsernameAction(
  username: string,
): Promise<ActionResult<{ username: string }>> {
  const row = await currentUserRow();
  if (!row) return NOT_LOGGED_IN;

  const name = username.trim();
  if (!name) return { ok: false, field: "username", message: "用户名不能为空" };
  if (name.length < USERNAME_MIN || name.length > USERNAME_MAX) {
    return {
      ok: false,
      field: "username",
      message: `用户名 ${USERNAME_MIN}–${USERNAME_MAX} 个字符`,
    };
  }
  if (!USERNAME_RE.test(name)) {
    return {
      ok: false,
      field: "username",
      message: "用户名只能包含中文、字母、数字、下划线或连字符",
    };
  }
  if (name === row.username) {
    return {
      ok: true,
      message: "用户名未变化",
      data: { username: name },
    };
  }

  const dup = await db
    .select({ id: userInfo.id })
    .from(userInfo)
    .where(eq(userInfo.username, name))
    .limit(1);
  if (dup.length > 0) {
    return { ok: false, field: "username", message: "用户名已被占用" };
  }

  try {
    await db
      .update(userInfo)
      .set({ username: name })
      .where(eq(userInfo.id, row.id));
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "ER_DUP_ENTRY") {
      return { ok: false, field: "username", message: "用户名已被占用" };
    }
    throw e;
  }

  revalidateUser(row);
  return { ok: true, message: "用户名已更新", data: { username: name } };
}

/* ── 3. 密码重设（OTP） ─────────────────────────────────── */

/**
 * 发送重设 OTP：目标 = auth_credential.user_key（登录主身份；signup/otp 同语义）。
 */
export async function sendResetOtpAction(): Promise<
  ActionResult<{ channel: "email" | "phone"; identity: string }>
> {
  const row = await currentUserRow();
  if (!row) return NOT_LOGGED_IN;

  const creds = await db
    .select({ userKey: authCredential.userKey })
    .from(authCredential)
    .where(eq(authCredential.id, row.authId))
    .limit(1);
  const userKey = creds[0]?.userKey;
  if (!userKey) {
    return {
      ok: false,
      field: "identity",
      message: "账号缺少登录身份，无法发送验证码",
    };
  }

  const target = otpTargetFromUserKey(userKey);
  const rl = await rateLimit({
    ...RATE_RULES.otpSend,
    id: `reset:${userKey.toLowerCase()}`,
  });
  if (!rl.ok) {
    return { ok: false, field: "identity", message: rateLimitMessage(rl.retryAfter) };
  }
  await sendOtp(target, "reset");
  return {
    ok: true,
    message: isMockOtpProvider()
      ? "验证码已发送到主身份（演示模式固定码 888888）"
      : "验证码已发送到主身份",
    data: {
      channel: target.email ? "email" : "phone",
      identity: userKey,
    },
  };
}

/**
 * OTP 校验 + 新密码落库（scene="reset"；≥8 字符；与当前密码相同 → 拒）。
 */
export async function resetPasswordAction(
  code: string,
  newPassword: string,
): Promise<ActionResult> {
  const row = await currentUserRow();
  if (!row) return NOT_LOGGED_IN;

  const creds = await db
    .select({ userKey: authCredential.userKey, passwordHash: authCredential.passwordHash })
    .from(authCredential)
    .where(eq(authCredential.id, row.authId))
    .limit(1);
  const cred = creds[0];
  if (!cred?.userKey) {
    return {
      ok: false,
      field: "identity",
      message: "账号缺少登录身份，无法校验验证码",
    };
  }

  if (!/^\d{6}$/.test(code)) {
    return { ok: false, field: "code", message: "验证码为 6 位数字" };
  }
  const target = otpTargetFromUserKey(cred.userKey);
  const vf = await rateLimit({
    ...RATE_RULES.otpVerifyFail,
    id: `reset:${cred.userKey.toLowerCase()}`,
  });
  if (!vf.ok) {
    return { ok: false, field: "code", message: rateLimitMessage(vf.retryAfter) };
  }
  const ok = await verifyOtp(target, "reset", code);
  if (!ok) return { ok: false, field: "code", message: "验证码不正确或已过期" };

  if (newPassword.length < 8) {
    return { ok: false, field: "newPassword", message: "密码至少 8 个字符" };
  }
  if (cred.passwordHash) {
    const { match } = verifyPassword(newPassword, cred.passwordHash);
    if (match) {
      return {
        ok: false,
        field: "newPassword",
        message: "新密码不能与当前密码相同",
      };
    }
  }

  await db
    .update(authCredential)
    .set({ passwordHash: hashPassword(newPassword) })
    .where(eq(authCredential.id, row.authId));

  revalidateUser(row);
  return { ok: true, message: "密码已重设" };
}

/* ── 4. 安全邮箱（OTP 验证后落库） ──────────────────────── */

/**
 * 发送安全邮箱 OTP：目标 = 用户填写的邮箱（可 ≠ 主身份）；purpose="bind"。
 */
export async function sendSecurityEmailOtpAction(
  email: string,
): Promise<ActionResult<{ email: string }>> {
  const row = await currentUserRow();
  if (!row) return NOT_LOGGED_IN;

  const v = email.trim();
  const chk = emailSchema.safeParse(v);
  if (!chk.success) {
    return {
      ok: false,
      field: "securityEmail",
      message: chk.error.issues[0]?.message ?? "邮箱格式不正确",
    };
  }
  const rl = await rateLimit({
    ...RATE_RULES.securityEmailOtp,
    id: `${row.id}:${v.toLowerCase()}`,
  });
  if (!rl.ok) {
    return { ok: false, field: "securityEmail", message: rateLimitMessage(rl.retryAfter) };
  }
  await sendOtp({ email: v }, "bind");
  return {
    ok: true,
    message: isMockOtpProvider()
      ? "验证码已发送到该邮箱（演示模式固定码 888888）"
      : "验证码已发送到该邮箱",
    data: { email: v },
  };
}

/**
 * OTP 校验 + 安全邮箱落库（purpose="bind"）。
 * - 空串 → 清除（无需验证码；与当前同 → 未变化）。
 * - 非空 → verifyOtp("bind") 通过 → 存 user_info.security_email。
 */
export async function setSecurityEmailAction(
  email: string,
  code: string,
): Promise<ActionResult<{ email: string | null }>> {
  const row = await currentUserRow();
  if (!row) return NOT_LOGGED_IN;

  const v = email.trim();
  if (v === "") {
    if ((row.securityEmail ?? null) === null) {
      return {
        ok: true,
        message: "安全邮箱未变化",
        data: { email: null },
      };
    }
    await db
      .update(userInfo)
      .set({ securityEmail: null })
      .where(eq(userInfo.id, row.id));
    revalidateUser(row);
    return { ok: true, message: "安全邮箱已清除", data: { email: null } };
  }

  const chk = emailSchema.safeParse(v);
  if (!chk.success) {
    return {
      ok: false,
      field: "securityEmail",
      message: chk.error.issues[0]?.message ?? "邮箱格式不正确",
    };
  }
  if (v === row.securityEmail) {
    return { ok: true, message: "安全邮箱未变化", data: { email: v } };
  }
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, field: "code", message: "验证码为 6 位数字" };
  }
  const vf = await rateLimit({
    ...RATE_RULES.otpVerifyFail,
    id: `bind:${v.toLowerCase()}`,
  });
  if (!vf.ok) {
    return { ok: false, field: "code", message: rateLimitMessage(vf.retryAfter) };
  }
  const ok = await verifyOtp({ email: v }, "bind", code);
  if (!ok) {
    return { ok: false, field: "code", message: "验证码不正确或已过期" };
  }

  await db
    .update(userInfo)
    .set({ securityEmail: v })
    .where(eq(userInfo.id, row.id));
  revalidateUser(row);
  return { ok: true, message: "安全邮箱已验证并更新", data: { email: v } };
}

/* ── 读取（页面槽用） ───────────────────────────────────── */

/** 当前会话用户的头像地址（静态 URL；无会话 / 无头像 → null）。 */
export async function getAvatarAction(): Promise<string | null> {
  const row = await currentUserRow();
  if (!row) return null;
  return resolveAvatar(
    row.id,
    extraAvatar(row.extra as UserInfoExtra | null | undefined),
  );
}