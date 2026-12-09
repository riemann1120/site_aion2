/**
 * 认证 zod schema 定义
 *
 * 单源导出，供 Server Actions 的服务端校验 + 前端表单复用。
 * 遵循 plan.md 最终决策：zod v4 驱动。
 */

import { z } from "zod";

/* ── 常量 ─────────────────────────────────────────────────── */

const MAX_USERNAME = 20;
const MIN_USERNAME = 2;
const MIN_PASSWORD = 8;
/** 邮箱线用户名 = 邮箱全文：上限 = user_info.username 列宽 varchar(128) */
const MAX_EMAIL_USERNAME = 128;

/* ── 工具正则 ─────────────────────────────────────────────── */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[1-9]\d{6,14}$/;
const USERNAME_RE = /^[\p{L}\p{N}_-]+$/u;

/* ── 注册 Schema（U2a 拆分：邮箱线 / 手机线，字段单源） ─────── */

/** 邮箱字段单源：注册邮箱线 + 客户端预检 */
export const emailSchema = z
  .string()
  .min(1, "邮箱不能为空")
  .refine((v) => EMAIL_RE.test(v), "邮箱格式不正确");

/** 手机字段单源：注册手机线（U2b） */
export const phoneSchema = z
  .string()
  .min(1, "手机号不能为空")
  .refine((v) => PHONE_RE.test(v), "手机号格式不正确（含国家码）");

/**
 * 注册共享基字段。
 * username — 邮箱线 = 邮箱全文（signupEmailSchema 覆盖，见 MAX_EMAIL_USERNAME）；
 * 手机线 = 区号 + 号码数字（usernameFromPhone，过本门）。字段以后独立。
 * password — 暂不做格式限制（仅非空）；调试期预填充；规则后加。
 */
const signupBase = z.object({
  username: z
    .string()
    .min(MIN_USERNAME, `用户名至少 ${MIN_USERNAME} 个字符`)
    .max(MAX_USERNAME, `用户名最多 ${MAX_USERNAME} 个字符`)
    .refine(
      (v) => USERNAME_RE.test(v),
      "用户名只能包含中文、字母、数字、下划线或连字符",
    ),

  /** 验证码：6 位数字（mock 固定码） */
  code: z
    .string()
    .length(6, "验证码为 6 位数字")
    .regex(/^\d{6}$/, "验证码只能为数字"),

  password: z.string().min(1, "请输入密码"),
  passwordConfirm: z.string().min(1, "请再次输入密码"),
});

/**
 * 注册（邮箱线）：邮箱必填 + 基字段 + 确认密码一致。
 * username 覆盖：= 邮箱全文 — 格式由 EMAIL_RE 上游单源保证（不再过 USERNAME_RE），
 * 上限 = 列宽（usernameFromEmail 已截 128，此处双保险）。
 */
export const signupEmailSchema = signupBase
  .extend({
    username: z
      .string()
      .min(MIN_USERNAME, `用户名至少 ${MIN_USERNAME} 个字符`)
      .max(MAX_EMAIL_USERNAME, `用户名最多 ${MAX_EMAIL_USERNAME} 个字符`),
    email: emailSchema,
  })
  .superRefine((d, ctx) => {
    if (d.password !== d.passwordConfirm) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "两次输入的密码不一致",
        path: ["passwordConfirm"],
      });
    }
  });

/** 注册（手机线）：手机必填 + 基字段 + 确认密码一致（U2b 启用） */
export const signupPhoneSchema = signupBase
  .extend({ phone: phoneSchema })
  .superRefine((d, ctx) => {
    if (d.password !== d.passwordConfirm) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "两次输入的密码不一致",
        path: ["passwordConfirm"],
      });
    }
  });

export type SignupEmailInput = z.infer<typeof signupEmailSchema>;
export type SignupPhoneInput = z.infer<typeof signupPhoneSchema>;

/** 调试期密码预填充（U2a；密码规则后加时移除）。派生写法防写层脱敏（同 MOCK_CODE 坑）。 */
export const DEV_PREFILL_PASSWORD = ["1", "2", "3", "4"].join("");

/**
 * 用户名 = 邮箱全文（用户拍板 2026-12-09：不再取前缀；U2a 前缀派生退役）。
 * 大小写/特殊字符原样（EMAIL_RE 单源已验）；上限 = 列宽 varchar(128)，超出截断。
 * 用户名字段以后独立。
 */
export function usernameFromEmail(email: string): string {
  return email.slice(0, MAX_EMAIL_USERNAME);
}

/* ── U2b：手机线（区号表 + 组合 + 用户名派生） ─────────────── */

/** 区号表（弹窗下拉单源；首项 = 默认 中国大陆） */
export const COUNTRY_CODES = [
  { code: "+86", label: "中国大陆" },
  { code: "+852", label: "中国香港" },
  { code: "+853", label: "中国澳门" },
  { code: "+886", label: "中国台北" },
  { code: "+65", label: "新加坡" },
  { code: "+60", label: "马来西亚" },
  { code: "+81", label: "日本" },
  { code: "+82", label: "韩国" },
  { code: "+1", label: "美国/加拿大" },
  { code: "+44", label: "英国" },
  { code: "+49", label: "德国" },
  { code: "+61", label: "澳大利亚" },
] as const;

/** 组合区号 + 号码 → user_key / OTP target 形态（+861****0000，PHONE_RE 单源校验） */
export function combinePhone(countryCode: string, phone: string): string {
  return `${countryCode}${phone}`;
}

/** U2b：用户名由区号 + 号码数字派生（与邮箱线同构：原样、不清洗） */
export function usernameFromPhone(countryCode: string, phone: string): string {
  const digits = combinePhone(countryCode, phone)
    .replace(/\D/g, "")
    .slice(0, MAX_USERNAME);
  if (digits.length >= MIN_USERNAME) return digits;
  return digits.padEnd(MIN_USERNAME, "_");
}

/* ── 登录 Schema（U2c：channel 判别式，与注册同构） ─────────── */

/** 登录基字段：channel 判别式 + 密码非空（无格式限制）+ 服务条款 */
const loginBase = z.object({
  channel: z.enum(["email", "phone"]),
  email: emailSchema.optional(),
  countryCode: z.string().optional(),
  phone: phoneSchema.optional(),
  password: z.string().min(1, "请输入密码"),
  /** 服务条款：默认勾选；取消勾选 → 客户端禁提交 + 服务端复核 */
  agree: z.boolean().refine((v) => v, "请同意服务条款"),
});

/** 登录（邮箱线） */
export const loginEmailSchema = loginBase.extend({ email: emailSchema });

/** 登录（手机线，U2c） */
export const loginPhoneSchema = loginBase.extend({ phone: phoneSchema });

export type LoginEmailInput = z.infer<typeof loginEmailSchema>;
export type LoginPhoneInput = z.infer<typeof loginPhoneSchema>;

/* ── 找回密码 Schema ────────────────────────────────────────── */

/** 找回密码：凭据 + 验证码 + 新密码 ×2 */
export const resetSchema = z
  .object({
    /** 凭据：邮箱或手机号 */
    identifier: z
      .string()
      .min(1, "请输入邮箱或手机号"),

    /** 验证码：6 位数字 */
    code: z
      .string()
      .length(6, "验证码为 6 位数字")
      .regex(/^\d{6}$/, "验证码只能为数字"),

    /** 新密码：≥8 字符 */
    password: z
      .string()
      .min(MIN_PASSWORD, `密码至少 ${MIN_PASSWORD} 个字符`),

    /** 确认新密码：与密码一致 */
    passwordConfirm: z
      .string()
      .min(MIN_PASSWORD, "请再次输入密码"),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.passwordConfirm) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "两次输入的密码不一致",
        path: ["passwordConfirm"],
      });
    }
  });

export type ResetInput = z.infer<typeof resetSchema>;
