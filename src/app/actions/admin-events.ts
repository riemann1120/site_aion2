"use server";

/**
 * 后台内容 Server Actions（活动 / 新闻 保存、提交、撤回、审核、直接发布、下线、删除草稿）
 * — admin_system.md §5。
 *
 * 约定：
 *   - 每个 action 第一行 requirePermission（写层权威，不是只隐藏按钮）；
 *   - 返回可序列化结果 { ok, error?, id?, message? }；
 *   - 审核通过 / 上线 / 下线 / 删除后 updateTag("events") 立即失效公开页缓存（Q1 方案 B）；
 *   - 审核通过 = 单事务：锁 revision + 锁内容行 → 冲突校验 → 应用 payload → 记 revision；
 *   - 自审默认禁止（ADMIN_ALLOW_SELF_REVIEW=1 可放开并记审计 [自审]）；
 *   - 每次成功写操作写 admin_audit_log。
 */

import { and, eq, ne } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db } from "@/lib/db";
import {
  adminRevision,
  eventActivity,
  eventNews,
} from "@/lib/db/schema";
import { nowCst } from "@/lib/db/time";
import { requirePermission, AdminAuthError } from "@/lib/admin/auth";
import { logAdminAudit } from "@/lib/admin/audit";
import {
  activityFormToPayload,
  activityPayloadToRowFields,
  activityRowToForm,
  newsFormToPayload,
  newsPayloadToRowFields,
  newsRowToForm,
  type ActivityFormValues,
  type ActivityPayload,
  type NewsFormValues,
  type NewsPayload,
} from "@/lib/events/admin-dal";
import {
  activityInputSchema,
  newsInputSchema,
  firstIssue,
} from "@/lib/events/validation";

export type AdminActionResult = {
  ok: boolean;
  error?: string;
  id?: number;
  message?: string;
};

function authError(e: unknown): AdminActionResult | null {
  if (e instanceof AdminAuthError) {
    return { ok: false, error: e.code === "UNAUTHENTICATED" ? "请先登录" : "无权限执行该操作" };
  }
  return null;
}

function allowSelfReview(): boolean {
  return process.env.ADMIN_ALLOW_SELF_REVIEW === "1";
}

/* ══════════════════════════════════════════════════════════════
 * 活动：保存 / 提交 / 撤回
 * ══════════════════════════════════════════════════════════════ */

export async function saveActivityAction(
  input: ActivityFormValues,
): Promise<AdminActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("events.edit");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }

  const parsed = activityInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const v = parsed.data;
  const now = nowCst();

  // slug 唯一性（排除自身）
  const dup = await db
    .select({ id: eventActivity.id })
    .from(eventActivity)
    .where(
      v.id
        ? and(eq(eventActivity.slug, v.slug), ne(eventActivity.id, v.id))
        : eq(eventActivity.slug, v.slug),
    )
    .limit(1);
  if (dup.length > 0) return { ok: false, error: `slug「${v.slug}」已被占用` };

  const payload = activityFormToPayload({ ...v, startAt: "", endAt: "" }, v.startAt, v.endAt);

  try {
    if (!v.id) {
      const [res] = await db.insert(eventActivity).values({
        slug: payload.slug,
        title: payload.title,
        kicker: payload.kicker,
        category: payload.category,
        summary: payload.summary,
        description: payload.description,
        reward: payload.reward,
        status: "draft",
        isFeatured: payload.isFeatured,
        sortOrder: payload.sortOrder,
        startAt: v.startAt,
        endAt: v.endAt,
        coverImage: payload.coverImage,
        coverAlt: payload.coverAlt,
        ctaLabel: payload.ctaLabel,
        ctaHref: payload.ctaHref,
        secondaryLabel: payload.secondaryLabel,
        secondaryHref: payload.secondaryHref,
        createdAt: now,
        updatedAt: now,
      });
      const id = Number(res.insertId);
      await logAdminAudit({
        actorId: ctx.userId,
        action: "activity.create",
        targetType: "activity",
        targetId: id,
        summary: `新建活动草稿「${payload.title}」`,
      });
      return { ok: true, id, message: "已保存草稿" };
    }

    const result = await db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(eventActivity)
        .where(eq(eventActivity.id, v.id!))
        .limit(1)
        .for("update");
      if (!row) return { ok: false as const, error: "活动不存在" };

      if (row.status === "published" || row.status === "archived") {
        // 已上线 / 已下线：不直接改行，写 pending 修改稿（Q2）
        const [existing] = await tx
          .select()
          .from(adminRevision)
          .where(
            and(
              eq(adminRevision.targetType, "activity"),
              eq(adminRevision.targetId, row.id),
              eq(adminRevision.status, "pending"),
            ),
          )
          .limit(1);
        if (existing) {
          await tx
            .update(adminRevision)
            .set({
              payload,
              baseUpdatedAt: row.updatedAt,
              submittedBy: ctx.userId,
              submittedAt: now,
            })
            .where(eq(adminRevision.id, existing.id));
        } else {
          await tx.insert(adminRevision).values({
            targetType: "activity",
            targetId: row.id,
            action: "update",
            payload,
            baseUpdatedAt: row.updatedAt,
            status: "pending",
            submittedBy: ctx.userId,
            submittedAt: now,
          });
        }
        return {
          ok: true as const,
          id: row.id,
          message: "已提交审核，审核通过后替换线上内容",
          auditAction: "activity.revision.submit",
          auditSummary: `提交活动修改待审「${payload.title}」`,
        };
      }

      // 草稿 / 待审 / 驳回：直接更新行
      await tx
        .update(eventActivity)
        .set({ ...activityPayloadToRowFields(payload), updatedAt: now })
        .where(eq(eventActivity.id, row.id));
      // 若处于待审，同步刷新其新建审核单的 payload
      if (row.status === "pending") {
        await tx
          .update(adminRevision)
          .set({ payload, baseUpdatedAt: now })
          .where(
            and(
              eq(adminRevision.targetType, "activity"),
              eq(adminRevision.targetId, row.id),
              eq(adminRevision.status, "pending"),
            ),
          );
      }
      return {
        ok: true as const,
        id: row.id,
        message: row.status === "pending" ? "已保存（待审核内容已同步更新）" : "已保存草稿",
        auditAction: "activity.update",
        auditSummary: `编辑活动「${payload.title}」`,
      };
    });

    if (result.ok && "auditAction" in result) {
      await logAdminAudit({
        actorId: ctx.userId,
        action: result.auditAction,
        targetType: "activity",
        targetId: result.id,
        summary: result.auditSummary,
      });
    }
    return result;
  } catch (e) {
    console.error("[admin] saveActivity failed:", e);
    return { ok: false, error: "保存失败，请稍后重试" };
  }
}

export async function submitActivityAction(id: number): Promise<AdminActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("events.edit");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const now = nowCst();
  try {
    const result = await db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(eventActivity)
        .where(eq(eventActivity.id, id))
        .limit(1)
        .for("update");
      if (!row) return { ok: false as const, error: "活动不存在" };
      if (row.status !== "draft" && row.status !== "rejected") {
        return { ok: false as const, error: "仅草稿或已驳回的内容可以提交审核" };
      }
      const payload = activityFormToPayload(
        { ...activityRowToForm(row), id: undefined } as Omit<ActivityFormValues, "id">,
        row.startAt,
        row.endAt,
      );
      await tx
        .update(eventActivity)
        .set({ status: "pending", updatedAt: now })
        .where(eq(eventActivity.id, row.id));
      const [existing] = await tx
        .select({ id: adminRevision.id })
        .from(adminRevision)
        .where(
          and(
            eq(adminRevision.targetType, "activity"),
            eq(adminRevision.targetId, row.id),
            eq(adminRevision.status, "pending"),
          ),
        )
        .limit(1);
      if (existing) {
        await tx
          .update(adminRevision)
          .set({ payload, baseUpdatedAt: row.updatedAt, submittedBy: ctx.userId, submittedAt: now })
          .where(eq(adminRevision.id, existing.id));
      } else {
        await tx.insert(adminRevision).values({
          targetType: "activity",
          targetId: row.id,
          action: "create",
          payload,
          baseUpdatedAt: row.updatedAt,
          status: "pending",
          submittedBy: ctx.userId,
          submittedAt: now,
        });
      }
      return { ok: true as const, title: row.title };
    });
    if (result.ok) {
      await logAdminAudit({
        actorId: ctx.userId,
        action: "activity.submit",
        targetType: "activity",
        targetId: id,
        summary: `提交活动审核「${result.title}」`,
      });
      return { ok: true, id, message: "已提交审核" };
    }
    return result;
  } catch (e) {
    console.error("[admin] submitActivity failed:", e);
    return { ok: false, error: "提交失败，请稍后重试" };
  }
}

/** 撤回：待审的行（新建）退回草稿；待审的修改稿（已上线行的修改）撤回为 withdrawn */
export async function withdrawActivityAction(id: number): Promise<AdminActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("events.edit");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const now = nowCst();
  try {
    const result = await db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(eventActivity)
        .where(eq(eventActivity.id, id))
        .limit(1)
        .for("update");
      if (!row) return { ok: false as const, error: "活动不存在" };
      const pendingRevs = await tx
        .select()
        .from(adminRevision)
        .where(
          and(
            eq(adminRevision.targetType, "activity"),
            eq(adminRevision.targetId, id),
            eq(adminRevision.status, "pending"),
          ),
        );
      if (row.status === "pending") {
        await tx
          .update(eventActivity)
          .set({ status: "draft", updatedAt: now })
          .where(eq(eventActivity.id, id));
      }
      for (const rev of pendingRevs) {
        if (rev.submittedBy !== ctx.userId) {
          return { ok: false as const, error: "只能撤回自己提交的审核" };
        }
        await tx
          .update(adminRevision)
          .set({ status: "withdrawn", reviewedAt: now, reviewNote: "提交人撤回" })
          .where(eq(adminRevision.id, rev.id));
      }
      return { ok: true as const, title: row.title, status: row.status };
    });
    if (result.ok) {
      await logAdminAudit({
        actorId: ctx.userId,
        action: "activity.withdraw",
        targetType: "activity",
        targetId: id,
        summary: `撤回活动审核「${result.title}」`,
      });
      return { ok: true, id, message: "已撤回" };
    }
    return result;
  } catch (e) {
    console.error("[admin] withdrawActivity failed:", e);
    return { ok: false, error: "撤回失败，请稍后重试" };
  }
}

/* ══════════════════════════════════════════════════════════════
 * 新闻：保存 / 提交 / 撤回
 * ══════════════════════════════════════════════════════════════ */

export async function saveNewsAction(input: NewsFormValues): Promise<AdminActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("events.edit");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const parsed = newsInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const v = parsed.data;
  const now = nowCst();

  const dup = await db
    .select({ id: eventNews.id })
    .from(eventNews)
    .where(v.id ? and(eq(eventNews.slug, v.slug), ne(eventNews.id, v.id)) : eq(eventNews.slug, v.slug))
    .limit(1);
  if (dup.length > 0) return { ok: false, error: `slug「${v.slug}」已被占用` };

  const payload = newsFormToPayload({ ...v, publishedAt: "" }, v.publishedAt);

  try {
    if (!v.id) {
      const [res] = await db.insert(eventNews).values({
        slug: payload.slug,
        title: payload.title,
        category: payload.category,
        excerpt: payload.excerpt,
        content: payload.content,
        coverImage: payload.coverImage,
        coverAlt: payload.coverAlt,
        source: payload.source,
        sourceUrl: payload.sourceUrl,
        isPinned: payload.isPinned,
        status: "draft",
        publishedAt: v.publishedAt,
        createdAt: now,
        updatedAt: now,
      });
      const id = Number(res.insertId);
      await logAdminAudit({
        actorId: ctx.userId,
        action: "news.create",
        targetType: "news",
        targetId: id,
        summary: `新建新闻草稿「${payload.title}」`,
      });
      return { ok: true, id, message: "已保存草稿" };
    }

    const result = await db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(eventNews)
        .where(eq(eventNews.id, v.id!))
        .limit(1)
        .for("update");
      if (!row) return { ok: false as const, error: "新闻不存在" };

      if (row.status === "published" || row.status === "archived") {
        const [existing] = await tx
          .select()
          .from(adminRevision)
          .where(
            and(
              eq(adminRevision.targetType, "news"),
              eq(adminRevision.targetId, row.id),
              eq(adminRevision.status, "pending"),
            ),
          )
          .limit(1);
        if (existing) {
          await tx
            .update(adminRevision)
            .set({ payload, baseUpdatedAt: row.updatedAt, submittedBy: ctx.userId, submittedAt: now })
            .where(eq(adminRevision.id, existing.id));
        } else {
          await tx.insert(adminRevision).values({
            targetType: "news",
            targetId: row.id,
            action: "update",
            payload,
            baseUpdatedAt: row.updatedAt,
            status: "pending",
            submittedBy: ctx.userId,
            submittedAt: now,
          });
        }
        return {
          ok: true as const,
          id: row.id,
          message: "已提交审核，审核通过后替换线上内容",
          auditAction: "news.revision.submit",
          auditSummary: `提交新闻修改待审「${payload.title}」`,
        };
      }

      await tx
        .update(eventNews)
        .set({ ...newsPayloadToRowFields(payload), updatedAt: now })
        .where(eq(eventNews.id, row.id));
      if (row.status === "pending") {
        await tx
          .update(adminRevision)
          .set({ payload, baseUpdatedAt: now })
          .where(
            and(
              eq(adminRevision.targetType, "news"),
              eq(adminRevision.targetId, row.id),
              eq(adminRevision.status, "pending"),
            ),
          );
      }
      return {
        ok: true as const,
        id: row.id,
        message: row.status === "pending" ? "已保存（待审核内容已同步更新）" : "已保存草稿",
        auditAction: "news.update",
        auditSummary: `编辑新闻「${payload.title}」`,
      };
    });

    if (result.ok && "auditAction" in result) {
      await logAdminAudit({
        actorId: ctx.userId,
        action: result.auditAction,
        targetType: "news",
        targetId: result.id,
        summary: result.auditSummary,
      });
    }
    return result;
  } catch (e) {
    console.error("[admin] saveNews failed:", e);
    return { ok: false, error: "保存失败，请稍后重试" };
  }
}

export async function submitNewsAction(id: number): Promise<AdminActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("events.edit");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const now = nowCst();
  try {
    const result = await db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(eventNews)
        .where(eq(eventNews.id, id))
        .limit(1)
        .for("update");
      if (!row) return { ok: false as const, error: "新闻不存在" };
      if (row.status !== "draft" && row.status !== "rejected") {
        return { ok: false as const, error: "仅草稿或已驳回的内容可以提交审核" };
      }
      const payload = newsFormToPayload(
        { ...newsRowToForm(row), id: undefined } as Omit<NewsFormValues, "id">,
        row.publishedAt,
      );
      await tx
        .update(eventNews)
        .set({ status: "pending", updatedAt: now })
        .where(eq(eventNews.id, row.id));
      const [existing] = await tx
        .select({ id: adminRevision.id })
        .from(adminRevision)
        .where(
          and(
            eq(adminRevision.targetType, "news"),
            eq(adminRevision.targetId, row.id),
            eq(adminRevision.status, "pending"),
          ),
        )
        .limit(1);
      if (existing) {
        await tx
          .update(adminRevision)
          .set({ payload, baseUpdatedAt: row.updatedAt, submittedBy: ctx.userId, submittedAt: now })
          .where(eq(adminRevision.id, existing.id));
      } else {
        await tx.insert(adminRevision).values({
          targetType: "news",
          targetId: row.id,
          action: "create",
          payload,
          baseUpdatedAt: row.updatedAt,
          status: "pending",
          submittedBy: ctx.userId,
          submittedAt: now,
        });
      }
      return { ok: true as const, title: row.title };
    });
    if (result.ok) {
      await logAdminAudit({
        actorId: ctx.userId,
        action: "news.submit",
        targetType: "news",
        targetId: id,
        summary: `提交新闻审核「${result.title}」`,
      });
      return { ok: true, id, message: "已提交审核" };
    }
    return result;
  } catch (e) {
    console.error("[admin] submitNews failed:", e);
    return { ok: false, error: "提交失败，请稍后重试" };
  }
}

export async function withdrawNewsAction(id: number): Promise<AdminActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("events.edit");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const now = nowCst();
  try {
    const result = await db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(eventNews)
        .where(eq(eventNews.id, id))
        .limit(1)
        .for("update");
      if (!row) return { ok: false as const, error: "新闻不存在" };
      const pendingRevs = await tx
        .select()
        .from(adminRevision)
        .where(
          and(
            eq(adminRevision.targetType, "news"),
            eq(adminRevision.targetId, id),
            eq(adminRevision.status, "pending"),
          ),
        );
      if (row.status === "pending") {
        await tx
          .update(eventNews)
          .set({ status: "draft", updatedAt: now })
          .where(eq(eventNews.id, id));
      }
      for (const rev of pendingRevs) {
        if (rev.submittedBy !== ctx.userId) {
          return { ok: false as const, error: "只能撤回自己提交的审核" };
        }
        await tx
          .update(adminRevision)
          .set({ status: "withdrawn", reviewedAt: now, reviewNote: "提交人撤回" })
          .where(eq(adminRevision.id, rev.id));
      }
      return { ok: true as const, title: row.title };
    });
    if (result.ok) {
      await logAdminAudit({
        actorId: ctx.userId,
        action: "news.withdraw",
        targetType: "news",
        targetId: id,
        summary: `撤回新闻审核「${result.title}」`,
      });
      return { ok: true, id, message: "已撤回" };
    }
    return result;
  } catch (e) {
    console.error("[admin] withdrawNews failed:", e);
    return { ok: false, error: "撤回失败，请稍后重试" };
  }
}

/* ══════════════════════════════════════════════════════════════
 * 审核（通过 / 驳回）— 新建与修改统一
 * ══════════════════════════════════════════════════════════════ */

export async function reviewRevisionAction(
  revisionId: number,
  decision: "approve" | "reject",
  note: string,
): Promise<AdminActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("events.review");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const now = nowCst();
  const trimmedNote = note.trim().slice(0, 500);
  if (decision === "reject" && trimmedNote.length < 2) {
    return { ok: false, error: "驳回必须填写理由（至少 2 个字）" };
  }

  let audit: { action: string; summary: string; targetType: string; targetId: number } | null = null;

  try {
    const result = await db.transaction(async (tx) => {
      const [rev] = await tx
        .select()
        .from(adminRevision)
        .where(eq(adminRevision.id, revisionId))
        .limit(1)
        .for("update");
      if (!rev) return { ok: false as const, error: "审核单不存在" };
      if (rev.status !== "pending") return { ok: false as const, error: "该审核单已被处理" };

      const isSelf = rev.submittedBy === ctx.userId;
      if (isSelf && !allowSelfReview()) {
        return { ok: false as const, error: "不能审核自己提交的内容（需由其他审核人处理）" };
      }
      const finalNote = isSelf ? `[自审] ${trimmedNote}`.trim() : trimmedNote;

      const isActivity = rev.targetType === "activity";
      const table = isActivity ? eventActivity : eventNews;

      // 锁内容行
      const [row] = isActivity
        ? await tx.select().from(eventActivity).where(eq(eventActivity.id, rev.targetId)).limit(1).for("update")
        : await tx.select().from(eventNews).where(eq(eventNews.id, rev.targetId)).limit(1).for("update");
      if (!row) return { ok: false as const, error: "目标内容不存在" };

      if (decision === "reject") {
        await tx
          .update(adminRevision)
          .set({ status: "rejected", reviewedBy: ctx.userId, reviewedAt: now, reviewNote: finalNote })
          .where(eq(adminRevision.id, rev.id));
        if (rev.action === "create" && (row.status === "pending" || row.status === "draft")) {
          await tx
            .update(table)
            .set({ status: "rejected", updatedAt: now })
            .where(eq(table.id, row.id));
        }
        return {
          ok: true as const,
          action: "revision.reject" as const,
          title: row.title,
          targetType: rev.targetType,
          targetId: row.id,
          selfReview: isSelf,
        };
      }

      // ── 通过 ──
      if (rev.action === "update" && rev.baseUpdatedAt) {
        if (row.updatedAt.getTime() !== rev.baseUpdatedAt.getTime()) {
          await tx
            .update(adminRevision)
            .set({
              status: "conflict",
              reviewedBy: ctx.userId,
              reviewedAt: now,
              reviewNote: "内容行在审核期间已被更新，请重新编辑提交",
            })
            .where(eq(adminRevision.id, rev.id));
          return { ok: false as const, error: "内容行在审核期间已被更新（版本冲突），请驳回后重新提交" };
        }
      }

      if (isActivity) {
        const p = rev.payload as ActivityPayload;
        const fields = activityPayloadToRowFields(p);
        // slug 冲突（改 slug 时）
        const clash = await tx
          .select({ id: eventActivity.id })
          .from(eventActivity)
          .where(and(eq(eventActivity.slug, fields.slug), ne(eventActivity.id, row.id)))
          .limit(1);
        if (clash.length > 0) {
          return { ok: false as const, error: `slug「${fields.slug}」已被其他活动占用` };
        }
        // 主推唯一：同一时间仅一张主推
        if (fields.isFeatured === 1) {
          await tx
            .update(eventActivity)
            .set({ isFeatured: 0, updatedAt: now })
            .where(and(eq(eventActivity.isFeatured, 1), ne(eventActivity.id, row.id)));
        }
        await tx
          .update(eventActivity)
          .set({ ...fields, status: "published", updatedAt: now })
          .where(eq(eventActivity.id, row.id));
      } else {
        const p = rev.payload as NewsPayload;
        const fields = newsPayloadToRowFields(p);
        const clash = await tx
          .select({ id: eventNews.id })
          .from(eventNews)
          .where(and(eq(eventNews.slug, fields.slug), ne(eventNews.id, row.id)))
          .limit(1);
        if (clash.length > 0) {
          return { ok: false as const, error: `slug「${fields.slug}」已被其他新闻占用` };
        }
        await tx
          .update(eventNews)
          .set({ ...fields, status: "published", updatedAt: now })
          .where(eq(eventNews.id, row.id));
      }

      await tx
        .update(adminRevision)
        .set({
          status: "approved",
          reviewedBy: ctx.userId,
          reviewedAt: now,
          appliedAt: now,
          reviewNote: finalNote,
        })
        .where(eq(adminRevision.id, rev.id));

      return {
        ok: true as const,
        action: "revision.approve" as const,
        title: row.title,
        targetType: rev.targetType,
        targetId: row.id,
        selfReview: isSelf,
      };
    });

    if (!result.ok) return result;

    // 事务外失效公开页缓存（Q1 方案 B）
    if (result.action === "revision.approve") {
      try {
        updateTag("events");
      } catch (e) {
        console.error("[admin] updateTag failed:", e);
      }
    }
    audit = {
      action: result.action,
      summary:
        result.action === "revision.approve"
          ? `审核通过并上线「${result.title}」${result.selfReview && allowSelfReview() ? "（自审）" : ""}`
          : `驳回「${result.title}」：${trimmedNote}`,
      targetType: result.targetType,
      targetId: result.targetId,
    };
    await logAdminAudit({
      actorId: ctx.userId,
      action: audit.action,
      targetType: audit.targetType,
      targetId: audit.targetId,
      summary: audit.summary,
      detail: { revisionId, decision, note: trimmedNote, selfReview: result.selfReview },
    });
    return {
      ok: true,
      id: result.targetId,
      message: decision === "approve" ? "已通过并上线" : "已驳回",
    };
  } catch (e) {
    console.error("[admin] reviewRevision failed:", e);
    return { ok: false, error: "审核失败，请稍后重试" };
  }
}

/* ══════════════════════════════════════════════════════════════
 * 直接发布 / 下线 / 恢复 / 删除草稿（events.publish，超管紧急通道）
 * ══════════════════════════════════════════════════════════════ */

export type ContentKind = "activity" | "news";

export async function publishDirectAction(
  kind: ContentKind,
  id: number,
): Promise<AdminActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("events.publish");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const now = nowCst();
  try {
    const result = await db.transaction(async (tx) => {
      const table = kind === "activity" ? eventActivity : eventNews;
      const [row] = await tx.select().from(table).where(eq(table.id, id)).limit(1).for("update");
      if (!row) return { ok: false as const, error: "内容不存在" };
      if (row.status === "published") return { ok: false as const, error: "内容已上线" };

      if (kind === "activity") {
        const [a] = await tx.select().from(eventActivity).where(eq(eventActivity.id, id)).limit(1);
        if (a && a.isFeatured === 1) {
          await tx
            .update(eventActivity)
            .set({ isFeatured: 0, updatedAt: now })
            .where(and(eq(eventActivity.isFeatured, 1), ne(eventActivity.id, id)));
        }
      }
      await tx.update(table).set({ status: "published", updatedAt: now }).where(eq(table.id, id));
      // 待审修改稿作废（直接发布了行内容）
      await tx
        .update(adminRevision)
        .set({ status: "withdrawn", reviewedBy: ctx.userId, reviewedAt: now, reviewNote: "直接发布，待审修改稿作废" })
        .where(
          and(
            eq(adminRevision.targetType, kind),
            eq(adminRevision.targetId, id),
            eq(adminRevision.status, "pending"),
          ),
        );
      return { ok: true as const, title: row.title, from: row.status };
    });
    if (!result.ok) return result;
    try {
      updateTag("events");
    } catch (e) {
      console.error("[admin] updateTag failed:", e);
    }
    await logAdminAudit({
      actorId: ctx.userId,
      action: `${kind}.publish`,
      targetType: kind,
      targetId: id,
      summary: `直接上线「${result.title}」（原状态 ${result.from}）`,
    });
    return { ok: true, id, message: "已上线" };
  } catch (e) {
    console.error("[admin] publishDirect failed:", e);
    return { ok: false, error: "操作失败，请稍后重试" };
  }
}

export async function archiveContentAction(
  kind: ContentKind,
  id: number,
): Promise<AdminActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("events.publish");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  const now = nowCst();
  try {
    const table = kind === "activity" ? eventActivity : eventNews;
    const [row] = await db.select().from(table).where(eq(table.id, id)).limit(1);
    if (!row) return { ok: false, error: "内容不存在" };
    if (row.status !== "published") return { ok: false, error: "仅已上线内容可以下线" };
    await db.transaction(async (tx) => {
      await tx.update(table).set({ status: "archived", updatedAt: now }).where(eq(table.id, id));
      await tx
        .update(adminRevision)
        .set({ status: "withdrawn", reviewedBy: ctx.userId, reviewedAt: now, reviewNote: "内容下线，待审修改稿作废" })
        .where(
          and(
            eq(adminRevision.targetType, kind),
            eq(adminRevision.targetId, id),
            eq(adminRevision.status, "pending"),
          ),
        );
    });
    try {
      updateTag("events");
    } catch (e) {
      console.error("[admin] updateTag failed:", e);
    }
    await logAdminAudit({
      actorId: ctx.userId,
      action: `${kind}.archive`,
      targetType: kind,
      targetId: id,
      summary: `下线「${row.title}」`,
    });
    return { ok: true, id, message: "已下线" };
  } catch (e) {
    console.error("[admin] archiveContent failed:", e);
    return { ok: false, error: "操作失败，请稍后重试" };
  }
}

export async function deleteDraftAction(
  kind: ContentKind,
  id: number,
): Promise<AdminActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("events.publish");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "操作失败" };
  }
  try {
    const table = kind === "activity" ? eventActivity : eventNews;
    const [row] = await db.select().from(table).where(eq(table.id, id)).limit(1);
    if (!row) return { ok: false, error: "内容不存在" };
    if (row.status !== "draft" && row.status !== "rejected") {
      return { ok: false, error: "仅草稿或已驳回的内容可以删除（已上线内容请下线）" };
    }
    await db.transaction(async (tx) => {
      await tx
        .delete(adminRevision)
        .where(and(eq(adminRevision.targetType, kind), eq(adminRevision.targetId, id)));
      await tx.delete(table).where(eq(table.id, id));
    });
    await logAdminAudit({
      actorId: ctx.userId,
      action: `${kind}.delete`,
      targetType: kind,
      targetId: id,
      summary: `删除草稿「${row.title}」`,
    });
    return { ok: true, message: "已删除" };
  } catch (e) {
    console.error("[admin] deleteDraft failed:", e);
    return { ok: false, error: "操作失败，请稍后重试" };
  }
}
