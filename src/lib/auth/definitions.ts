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

/* ── 工具正则 ─────────────────────────────────────────────── */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[1-9]\d{6,14}$/;
const USERNAME_RE = /^[\p{L}\p{N}_-]+$/u;

/* ── 注册 Schema ──────────────────────────────────────────── */

/** 注册表单：用户名 + 邮箱/手机 + 验证码 + 密码 */
export const signupSchema = z
  .object({
    /** 显示名：2–20 字符，中文/字母/数字/下划线/连字符 */
    username: z
      .string()
      .min(MIN_USERNAME, `用户名至少 ${MIN_USERNAME} 个字符`)
      .max(MAX_USERNAME, `用户名最多 ${MAX_USERNAME} 个字符`)
      .refine(
        (v) => USERNAME_RE.test(v),
        "用户名只能包含中文、字母、数字、下划线或连字符",
      ),

    /** 邮箱（选填，需和手机其二） */
    email: z
      .string()
      .min(1, "邮箱不能为空")
      .refine((v) => EMAIL_RE.test(v), "邮箱格式不正确"),

    /** 手机号（选填，需和邮箱其二，带区号） */
    phone: z
      .string()
      .min(1, "手机号不能为空")
      .refine((v) => PHONE_RE.test(v), "手机号格式不正确（含国家码）"),

    /** 验证码：6 位数字（mock 固定码） */
    code: z
      .string()
      .length(6, "验证码为 6 位数字")
      .regex(/^\d{6}$/, "验证码只能为数字"),

    /** 密码：≥8 字符 */
    password: z
      .string()
      .min(MIN_PASSWORD, `密码至少 ${MIN_PASSWORD} 个字符`),
  })
  .superRefine((data, ctx) => {
    const hasEmail = EMAIL_RE.test(data.email);
    const hasPhone = PHONE_RE.test(data.phone);

    if (!hasEmail && !hasPhone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "请提供邮箱或手机号",
        path: ["email"],
      });
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "请提供邮箱或手机号",
        path: ["phone"],
      });
    }
  });

export type SignupInput = z.infer<typeof signupSchema>;

/* ── 登录 Schema ──────────────────────────────────────────── */

/** 登录表单：邮箱/手机 + 密码 */
export const loginSchema = z.object({
  /** 凭据：邮箱或手机号（其二） */
  identifier: z
    .string()
    .min(1, "请输入邮箱或手机号"),

  /** 密码：≥8 字符 */
  password: z
    .string()
    .min(MIN_PASSWORD, `密码至少 ${MIN_PASSWORD} 个字符`),
});

export type LoginInput = z.infer<typeof loginSchema>;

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
