/**
 * 后台表单校验（zod，服务端权威；客户端只做基础 required/maxlength）。
 *
 * 时间字段：表单 datetime-local 字符串 "YYYY-MM-DDTHH:mm"（= 北京墙钟）→ 伪 UTC Date
 * （new Date(s + ":00.000Z")），与 lib/db/time.ts 约定一致。
 */

import { z } from "zod";
import { ACTIVITY_CATEGORIES, NEWS_CATEGORIES } from "./constants";

const activityCategoryKeys = ACTIVITY_CATEGORIES.map((c) => c.key) as [
  string,
  ...string[],
];
const newsCategoryKeys = NEWS_CATEGORIES.map((c) => c.key) as [
  string,
  ...string[],
];

/** "YYYY-MM-DDTHH:mm"（北京墙钟）→ 伪 UTC Date */
export function parseCstLocal(v: string): Date {
  const s = v.trim();
  const withSec = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) ? `${s}:00` : s;
  return new Date(`${withSec}.000Z`);
}

/** 伪 UTC Date → "YYYY-MM-DDTHH:mm"（datetime-local 默认值） */
export function toCstLocal(d: Date): string {
  return d.toISOString().slice(0, 16);
}

const cstLocal = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "时间格式不正确")
  .transform(parseCstLocal)
  .refine((d) => !Number.isNaN(d.getTime()), "时间格式不正确");

const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const httpOrPath = z
  .string()
  .trim()
  .max(512)
  .refine(
    (v) => v === "" || v.startsWith("/") || /^https?:\/\//.test(v),
    "链接需以 / 或 http(s):// 开头",
  );

export const activityInputSchema = z
  .object({
    id: z.coerce.number().int().positive().optional(),
    slug: z
      .string()
      .trim()
      .min(2, "slug 至少 2 个字符")
      .max(80, "slug 最多 80 个字符")
      .regex(slugRe, "slug 只能用小写字母、数字和连字符"),
    title: z.string().trim().min(2, "标题至少 2 个字符").max(120, "标题最多 120 个字符"),
    kicker: z.string().trim().max(80).default(""),
    category: z.enum(activityCategoryKeys, { message: "分类不合法" }),
    summary: z.string().trim().max(500, "简介最多 500 字").default(""),
    description: z.string().max(20000, "活动说明过长").default(""),
    reward: z.string().trim().max(255).default(""),
    coverImage: z.string().trim().max(512).default(""),
    coverAlt: z.string().trim().max(160).default(""),
    ctaLabel: z.string().trim().max(32).default(""),
    ctaHref: httpOrPath.default(""),
    secondaryLabel: z.string().trim().max(32).default(""),
    secondaryHref: httpOrPath.default(""),
    sortOrder: z.coerce.number().int().min(-9999).max(9999).default(0),
    startAt: cstLocal,
    endAt: cstLocal,
    isFeatured: z.boolean().default(false),
  })
  .refine((d) => d.startAt.getTime() < d.endAt.getTime(), {
    message: "结束时间必须晚于开始时间",
    path: ["endAt"],
  });

export type ActivityInput = z.infer<typeof activityInputSchema>;

export const newsInputSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  slug: z
    .string()
    .trim()
    .min(2, "slug 至少 2 个字符")
    .max(120, "slug 最多 120 个字符")
    .regex(slugRe, "slug 只能用小写字母、数字和连字符"),
  title: z.string().trim().min(2, "标题至少 2 个字符").max(160, "标题最多 160 个字符"),
  category: z.enum(newsCategoryKeys, { message: "分类不合法" }),
  excerpt: z.string().trim().max(400, "摘要最多 400 字").default(""),
  content: z.string().max(40000, "正文过长").default(""),
  coverImage: z.string().trim().max(512).default(""),
  coverAlt: z.string().trim().max(160).default(""),
  source: z.string().trim().max(64).default(""),
  sourceUrl: httpOrPath.default(""),
  isPinned: z.boolean().default(false),
  publishedAt: cstLocal,
});

export type NewsInput = z.infer<typeof newsInputSchema>;

/** zod 错误 → 首个可读消息 */
export function firstIssue(err: z.ZodError): string {
  const i = err.issues[0];
  return i ? i.message : "输入不合法";
}
