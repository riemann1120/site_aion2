/**
 * 后台 DAL（活动 / 新闻 / 审核单 / 审计 / 管理员 / 用户组）— admin_system.md §4–§7。
 *
 * 仅供服务端（后台页面 / Server Actions / 预览页）调用；
 * 鉴权在调用方（页面 layout/页面 或 action 的 requirePermission）完成。
 */

import { and, asc, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  adminAuditLog,
  adminGroup,
  adminGroupMember,
  adminGroupPermission,
  adminRevision,
  adminUser,
  eventActivity,
  eventNews,
  userInfo,
} from "@/lib/db/schema";
import type {
  DbEventActivity,
  DbEventNews,
  RevisionAction,
  RevisionTargetType,
} from "@/lib/db/schema";
import { CONTENT_STATUSES, type ContentStatus } from "./constants";

/* ══════════════════════════════════════════════════════════════
 * 表单值 ↔ 行 / payload
 * ══════════════════════════════════════════════════════════════ */

export interface ActivityFormValues {
  id?: number;
  slug: string;
  title: string;
  kicker: string;
  category: string;
  summary: string;
  description: string;
  reward: string;
  coverImage: string;
  coverAlt: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  sortOrder: number;
  /** datetime-local 串（北京墙钟 "YYYY-MM-DDTHH:mm"） */
  startAt: string;
  endAt: string;
  isFeatured: boolean;
}

export interface NewsFormValues {
  id?: number;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  content: string;
  coverImage: string;
  coverAlt: string;
  source: string;
  sourceUrl: string;
  isPinned: boolean;
  publishedAt: string;
}

/** 审核 payload（JSON 存储；时间用 ISO 串，读回转 Date） */
export interface ActivityPayload {
  slug: string;
  title: string;
  kicker: string;
  category: string;
  summary: string;
  description: string;
  reward: string;
  coverImage: string;
  coverAlt: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  sortOrder: number;
  startAt: string;
  endAt: string;
  isFeatured: number;
}

export interface NewsPayload {
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  content: string;
  coverImage: string;
  coverAlt: string;
  source: string;
  sourceUrl: string;
  isPinned: number;
  publishedAt: string;
}

function isoLocal(d: Date): string {
  return d.toISOString().slice(0, 16);
}

export function activityRowToForm(row: DbEventActivity): ActivityFormValues {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    kicker: row.kicker,
    category: row.category,
    summary: row.summary,
    description: row.description ?? "",
    reward: row.reward,
    coverImage: row.coverImage,
    coverAlt: row.coverAlt,
    ctaLabel: row.ctaLabel,
    ctaHref: row.ctaHref,
    secondaryLabel: row.secondaryLabel,
    secondaryHref: row.secondaryHref,
    sortOrder: row.sortOrder,
    startAt: isoLocal(row.startAt),
    endAt: isoLocal(row.endAt),
    isFeatured: row.isFeatured === 1,
  };
}

export function newsRowToForm(row: DbEventNews): NewsFormValues {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    excerpt: row.excerpt,
    content: row.content ?? "",
    coverImage: row.coverImage,
    coverAlt: row.coverAlt,
    source: row.source,
    sourceUrl: row.sourceUrl,
    isPinned: row.isPinned === 1,
    publishedAt: isoLocal(row.publishedAt),
  };
}

export function activityPayloadToForm(p: unknown): ActivityFormValues | null {
  if (!p || typeof p !== "object") return null;
  const o = p as Partial<ActivityPayload>;
  if (typeof o.slug !== "string" || typeof o.title !== "string") return null;
  const dt = (s: unknown) => (typeof s === "string" ? s.slice(0, 16) : "");
  return {
    slug: o.slug,
    title: o.title,
    kicker: o.kicker ?? "",
    category: o.category ?? "creative",
    summary: o.summary ?? "",
    description: o.description ?? "",
    reward: o.reward ?? "",
    coverImage: o.coverImage ?? "",
    coverAlt: o.coverAlt ?? "",
    ctaLabel: o.ctaLabel ?? "",
    ctaHref: o.ctaHref ?? "",
    secondaryLabel: o.secondaryLabel ?? "",
    secondaryHref: o.secondaryHref ?? "",
    sortOrder: Number(o.sortOrder ?? 0),
    startAt: dt(o.startAt),
    endAt: dt(o.endAt),
    isFeatured: Boolean(o.isFeatured),
  };
}

export function newsPayloadToForm(p: unknown): NewsFormValues | null {
  if (!p || typeof p !== "object") return null;
  const o = p as Partial<NewsPayload>;
  if (typeof o.slug !== "string" || typeof o.title !== "string") return null;
  return {
    slug: o.slug,
    title: o.title,
    category: o.category ?? "announcement",
    excerpt: o.excerpt ?? "",
    content: o.content ?? "",
    coverImage: o.coverImage ?? "",
    coverAlt: o.coverAlt ?? "",
    source: o.source ?? "",
    sourceUrl: o.sourceUrl ?? "",
    isPinned: Boolean(o.isPinned),
    publishedAt: typeof o.publishedAt === "string" ? o.publishedAt.slice(0, 16) : "",
  };
}

/* ══════════════════════════════════════════════════════════════
 * 内容行 ↔ payload 互转（审核通过时应用）
 * ══════════════════════════════════════════════════════════════ */

export function activityFormToPayload(
  v: Omit<ActivityFormValues, "id">,
  startAt: Date,
  endAt: Date,
): ActivityPayload {
  return {
    slug: v.slug,
    title: v.title,
    kicker: v.kicker,
    category: v.category,
    summary: v.summary,
    description: v.description,
    reward: v.reward,
    coverImage: v.coverImage,
    coverAlt: v.coverAlt,
    ctaLabel: v.ctaLabel,
    ctaHref: v.ctaHref,
    secondaryLabel: v.secondaryLabel,
    secondaryHref: v.secondaryHref,
    sortOrder: v.sortOrder,
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    isFeatured: v.isFeatured ? 1 : 0,
  };
}

export function newsFormToPayload(
  v: Omit<NewsFormValues, "id">,
  publishedAt: Date,
): NewsPayload {
  return {
    slug: v.slug,
    title: v.title,
    category: v.category,
    excerpt: v.excerpt,
    content: v.content,
    coverImage: v.coverImage,
    coverAlt: v.coverAlt,
    source: v.source,
    sourceUrl: v.sourceUrl,
    isPinned: v.isPinned ? 1 : 0,
    publishedAt: publishedAt.toISOString(),
  };
}

/** payload → 内容行可写字段（Date 还原） */
export function activityPayloadToRowFields(p: ActivityPayload) {
  return {
    slug: p.slug,
    title: p.title,
    kicker: p.kicker,
    category: p.category,
    summary: p.summary,
    description: p.description,
    reward: p.reward,
    coverImage: p.coverImage,
    coverAlt: p.coverAlt,
    ctaLabel: p.ctaLabel,
    ctaHref: p.ctaHref,
    secondaryLabel: p.secondaryLabel,
    secondaryHref: p.secondaryHref,
    sortOrder: p.sortOrder,
    startAt: new Date(p.startAt),
    endAt: new Date(p.endAt),
    isFeatured: p.isFeatured ? 1 : 0,
  };
}

export function newsPayloadToRowFields(p: NewsPayload) {
  return {
    slug: p.slug,
    title: p.title,
    category: p.category,
    excerpt: p.excerpt,
    content: p.content,
    coverImage: p.coverImage,
    coverAlt: p.coverAlt,
    source: p.source,
    sourceUrl: p.sourceUrl,
    isPinned: p.isPinned ? 1 : 0,
    publishedAt: new Date(p.publishedAt),
  };
}

/* ══════════════════════════════════════════════════════════════
 * 列表（活动 / 新闻）
 * ══════════════════════════════════════════════════════════════ */

export interface AdminActivityItem {
  row: DbEventActivity;
  pendingRevisionId: number | null;
  rejectedRevisionId: number | null;
}

export interface AdminNewsItem {
  row: DbEventNews;
  pendingRevisionId: number | null;
  rejectedRevisionId: number | null;
}

function normalizeStatus(v: string | undefined): ContentStatus | null {
  return v && (CONTENT_STATUSES as readonly string[]).includes(v)
    ? (v as ContentStatus)
    : null;
}

async function statusCounts(table: typeof eventActivity | typeof eventNews) {
  const rows = await db
    .select({ status: table.status, n: sql<number>`count(*)` })
    .from(table)
    .groupBy(table.status);
  const out: Record<string, number> = {};
  for (const r of rows) out[r.status] = Number(r.n);
  return out;
}

async function revisionsForTargets(targetType: RevisionTargetType) {
  const rows = await db
    .select({
      id: adminRevision.id,
      targetId: adminRevision.targetId,
      status: adminRevision.status,
    })
    .from(adminRevision)
    .where(
      and(
        eq(adminRevision.targetType, targetType),
        inArray(adminRevision.status, ["pending", "rejected"]),
      ),
    )
    .orderBy(desc(adminRevision.id));
  const pending = new Map<number, number>();
  const rejected = new Map<number, number>();
  for (const r of rows) {
    if (r.status === "pending" && !pending.has(r.targetId)) pending.set(r.targetId, r.id);
    if (r.status === "rejected" && !rejected.has(r.targetId)) rejected.set(r.targetId, r.id);
  }
  return { pending, rejected };
}

export async function listActivitiesAdmin(opts: {
  q?: string;
  status?: string;
}): Promise<{
  items: AdminActivityItem[];
  counts: Record<string, number>;
  total: number;
}> {
  const q = opts.q?.trim();
  const st = normalizeStatus(opts.status);
  const conds = [];
  if (q) {
    conds.push(
      or(like(eventActivity.title, `%${q}%`), like(eventActivity.slug, `%${q}%`)),
    );
  }
  if (st) conds.push(eq(eventActivity.status, st));
  const rows = await db
    .select()
    .from(eventActivity)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(eventActivity.sortOrder), asc(eventActivity.id));
  const [revs, counts] = await Promise.all([
    revisionsForTargets("activity"),
    statusCounts(eventActivity),
  ]);
  return {
    items: rows.map((row) => ({
      row,
      pendingRevisionId: revs.pending.get(row.id) ?? null,
      rejectedRevisionId: revs.rejected.get(row.id) ?? null,
    })),
    counts,
    total: Object.values(counts).reduce((a, b) => a + b, 0),
  };
}

export async function listNewsAdmin(opts: {
  q?: string;
  status?: string;
}): Promise<{
  items: AdminNewsItem[];
  counts: Record<string, number>;
  total: number;
}> {
  const q = opts.q?.trim();
  const st = normalizeStatus(opts.status);
  const conds = [];
  if (q) {
    conds.push(or(like(eventNews.title, `%${q}%`), like(eventNews.slug, `%${q}%`)));
  }
  if (st) conds.push(eq(eventNews.status, st));
  const rows = await db
    .select()
    .from(eventNews)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(eventNews.isPinned), desc(eventNews.publishedAt), desc(eventNews.id));
  const [revs, counts] = await Promise.all([
    revisionsForTargets("news"),
    statusCounts(eventNews),
  ]);
  return {
    items: rows.map((row) => ({
      row,
      pendingRevisionId: revs.pending.get(row.id) ?? null,
      rejectedRevisionId: revs.rejected.get(row.id) ?? null,
    })),
    counts,
    total: Object.values(counts).reduce((a, b) => a + b, 0),
  };
}

/* ══════════════════════════════════════════════════════════════
 * 编辑页数据（行 / 待审 / 最新驳回）
 * ══════════════════════════════════════════════════════════════ */

export interface ActivityEditorData {
  row: DbEventActivity;
  form: ActivityFormValues;
  /** row = 直接编辑行；revision = 正在编辑待审/驳回的修改稿 */
  source: "row" | "revision";
  revisionId: number | null;
  revisionStatus: string | null;
  pendingRevisionId: number | null;
  reviewNote: string;
}

export async function getActivityEditorData(
  id: number,
): Promise<ActivityEditorData | null> {
  const [row] = await db
    .select()
    .from(eventActivity)
    .where(eq(eventActivity.id, id))
    .limit(1);
  if (!row) return null;

  const revs = await db
    .select()
    .from(adminRevision)
    .where(
      and(
        eq(adminRevision.targetType, "activity"),
        eq(adminRevision.targetId, id),
        inArray(adminRevision.status, ["pending", "rejected"]),
      ),
    )
    .orderBy(desc(adminRevision.id));
  const pending = revs.find((r) => r.status === "pending") ?? null;
  const rejected = revs.find((r) => r.status === "rejected") ?? null;

  // 已上线行的修改走 revision；未上线行直接编辑行
  const editableByRow = row.status !== "published" && row.status !== "archived";
  if (!editableByRow) {
    const rev = pending ?? rejected;
    if (rev) {
      const form = activityPayloadToForm(rev.payload);
      if (form) {
        return {
          row,
          form: { ...form, id: row.id },
          source: "revision",
          revisionId: rev.id,
          revisionStatus: rev.status,
          pendingRevisionId: pending?.id ?? null,
          reviewNote: rev.reviewNote,
        };
      }
    }
  }
  return {
    row,
    form: activityRowToForm(row),
    source: "row",
    revisionId: null,
    revisionStatus: null,
    pendingRevisionId: pending?.id ?? null,
    reviewNote: rejected?.reviewNote ?? "",
  };
}

export interface NewsEditorData {
  row: DbEventNews;
  form: NewsFormValues;
  source: "row" | "revision";
  revisionId: number | null;
  revisionStatus: string | null;
  pendingRevisionId: number | null;
  reviewNote: string;
}

export async function getNewsEditorData(id: number): Promise<NewsEditorData | null> {
  const [row] = await db
    .select()
    .from(eventNews)
    .where(eq(eventNews.id, id))
    .limit(1);
  if (!row) return null;

  const revs = await db
    .select()
    .from(adminRevision)
    .where(
      and(
        eq(adminRevision.targetType, "news"),
        eq(adminRevision.targetId, id),
        inArray(adminRevision.status, ["pending", "rejected"]),
      ),
    )
    .orderBy(desc(adminRevision.id));
  const pending = revs.find((r) => r.status === "pending") ?? null;
  const rejected = revs.find((r) => r.status === "rejected") ?? null;

  const editableByRow = row.status !== "published" && row.status !== "archived";
  if (!editableByRow) {
    const rev = pending ?? rejected;
    if (rev) {
      const form = newsPayloadToForm(rev.payload);
      if (form) {
        return {
          row,
          form: { ...form, id: row.id },
          source: "revision",
          revisionId: rev.id,
          revisionStatus: rev.status,
          pendingRevisionId: pending?.id ?? null,
          reviewNote: rev.reviewNote,
        };
      }
    }
  }
  return {
    row,
    form: newsRowToForm(row),
    source: "row",
    revisionId: null,
    revisionStatus: null,
    pendingRevisionId: pending?.id ?? null,
    reviewNote: rejected?.reviewNote ?? "",
  };
}

/* ══════════════════════════════════════════════════════════════
 * 审核队列
 * ══════════════════════════════════════════════════════════════ */

export interface ReviewQueueItem {
  id: number;
  targetType: RevisionTargetType;
  targetId: number;
  action: RevisionAction;
  status: string;
  submittedBy: number;
  submittedByName: string;
  submittedAt: Date;
  reviewedAt: Date | null;
  reviewNote: string;
  title: string;
  slug: string;
  /** 内容行当前状态（已上线行的修改 = published；新建 = draft/pending/rejected） */
  targetStatus: string;
  targetUpdatedAt: Date | null;
}

async function attachTargets(
  revs: Array<typeof adminRevision.$inferSelect>,
): Promise<ReviewQueueItem[]> {
  const activityIds = revs.filter((r) => r.targetType === "activity").map((r) => r.targetId);
  const newsIds = revs.filter((r) => r.targetType === "news").map((r) => r.targetId);
  const [aRows, nRows] = await Promise.all([
    activityIds.length
      ? db
          .select({
            id: eventActivity.id,
            title: eventActivity.title,
            slug: eventActivity.slug,
            status: eventActivity.status,
            updatedAt: eventActivity.updatedAt,
          })
          .from(eventActivity)
          .where(inArray(eventActivity.id, activityIds))
      : Promise.resolve([]),
    newsIds.length
      ? db
          .select({
            id: eventNews.id,
            title: eventNews.title,
            slug: eventNews.slug,
            status: eventNews.status,
            updatedAt: eventNews.updatedAt,
          })
          .from(eventNews)
          .where(inArray(eventNews.id, newsIds))
      : Promise.resolve([]),
  ]);
  const aMap = new Map(aRows.map((r) => [r.id, r]));
  const nMap = new Map(nRows.map((r) => [r.id, r]));

  const userIds = [...new Set(revs.map((r) => r.submittedBy))];
  const users = userIds.length
    ? await db
        .select({ id: userInfo.id, username: userInfo.username })
        .from(userInfo)
        .where(inArray(userInfo.id, userIds))
    : [];
  const uMap = new Map(users.map((u) => [u.id, u.username]));

  return revs.map((r) => {
    const t =
      r.targetType === "activity"
        ? aMap.get(r.targetId)
        : r.targetType === "news"
          ? nMap.get(r.targetId)
          : undefined;
    return {
      id: r.id,
      targetType: r.targetType as RevisionTargetType,
      targetId: r.targetId,
      action: r.action as RevisionAction,
      status: r.status,
      submittedBy: r.submittedBy,
      submittedByName: uMap.get(r.submittedBy) ?? `#${r.submittedBy}`,
      submittedAt: r.submittedAt,
      reviewedAt: r.reviewedAt,
      reviewNote: r.reviewNote,
      title: t?.title ?? `（内容 #${r.targetId} 已不存在）`,
      slug: t?.slug ?? "",
      targetStatus: t?.status ?? "—",
      targetUpdatedAt: t?.updatedAt ?? null,
    };
  });
}

export async function listPendingRevisions(): Promise<ReviewQueueItem[]> {
  const revs = await db
    .select()
    .from(adminRevision)
    .where(eq(adminRevision.status, "pending"))
    .orderBy(asc(adminRevision.submittedAt), asc(adminRevision.id));
  return attachTargets(revs);
}

export async function listRecentReviewed(limit = 20): Promise<ReviewQueueItem[]> {
  const revs = await db
    .select()
    .from(adminRevision)
    .where(inArray(adminRevision.status, ["approved", "rejected", "withdrawn", "conflict"]))
    .orderBy(desc(adminRevision.reviewedAt), desc(adminRevision.id))
    .limit(limit);
  return attachTargets(revs);
}

export async function getPendingReviewCount(): Promise<number> {
  const [r] = await db
    .select({ n: sql<number>`count(*)` })
    .from(adminRevision)
    .where(eq(adminRevision.status, "pending"));
  return Number(r?.n ?? 0);
}

export async function getRevisionDetail(id: number) {
  const [rev] = await db
    .select()
    .from(adminRevision)
    .where(eq(adminRevision.id, id))
    .limit(1);
  if (!rev) return null;
  const [item] = await attachTargets([rev]);
  return { rev, item };
}

/* ══════════════════════════════════════════════════════════════
 * 预览数据（直查库，不走缓存；pending/rejected 修改稿覆盖行数据）
 * ══════════════════════════════════════════════════════════════ */

export interface PreviewActivityData {
  row: DbEventActivity;
  /** 预览内容来自：row = 行本身；revision = 待审/驳回的修改稿 */
  source: "row" | "revision";
  revisionStatus: string | null;
  revisionId: number | null;
  /** 修改稿提交人（自审校验用） */
  submittedBy: number | null;
  reviewNote: string;
}

export async function getActivityPreviewData(
  id: number,
): Promise<PreviewActivityData | null> {
  const ed = await getActivityEditorData(id);
  if (!ed) return null;
  if (ed.source === "revision" && ed.revisionId) {
    const [rev] = await db
      .select()
      .from(adminRevision)
      .where(eq(adminRevision.id, ed.revisionId))
      .limit(1);
    const p = rev ? (rev.payload as ActivityPayload) : null;
    if (rev && p) {
      return {
        row: { ...ed.row, ...activityPayloadToRowFields(p), id: ed.row.id },
        source: "revision",
        revisionStatus: rev.status,
        revisionId: rev.id,
        submittedBy: rev.submittedBy,
        reviewNote: rev.reviewNote,
      };
    }
  }
  return {
    row: ed.row,
    source: "row",
    revisionStatus: null,
    revisionId: null,
    submittedBy: null,
    reviewNote: ed.reviewNote,
  };
}

export interface PreviewNewsData {
  row: DbEventNews;
  source: "row" | "revision";
  revisionStatus: string | null;
  revisionId: number | null;
  submittedBy: number | null;
  reviewNote: string;
}

export async function getNewsPreviewData(id: number): Promise<PreviewNewsData | null> {
  const ed = await getNewsEditorData(id);
  if (!ed) return null;
  if (ed.source === "revision" && ed.revisionId) {
    const [rev] = await db
      .select()
      .from(adminRevision)
      .where(eq(adminRevision.id, ed.revisionId))
      .limit(1);
    const p = rev ? (rev.payload as NewsPayload) : null;
    if (rev && p) {
      return {
        row: { ...ed.row, ...newsPayloadToRowFields(p), id: ed.row.id },
        source: "revision",
        revisionStatus: rev.status,
        revisionId: rev.id,
        submittedBy: rev.submittedBy,
        reviewNote: rev.reviewNote,
      };
    }
  }
  return {
    row: ed.row,
    source: "row",
    revisionStatus: null,
    revisionId: null,
    submittedBy: null,
    reviewNote: ed.reviewNote,
  };
}

/* ══════════════════════════════════════════════════════════════
 * 审计日志
 * ══════════════════════════════════════════════════════════════ */

export interface AuditRow {
  id: number;
  actorId: number;
  actorName: string;
  action: string;
  targetType: string;
  targetId: number | null;
  summary: string;
  ip: string | null;
  createdAt: Date;
}

export async function listAuditLogs(opts: {
  action?: string;
  actorId?: number;
  page?: number;
  pageSize?: number;
}): Promise<{ items: AuditRow[]; total: number; page: number; pageSize: number }> {
  const pageSize = opts.pageSize ?? 30;
  const page = Math.max(1, opts.page ?? 1);
  const conds = [];
  if (opts.action) conds.push(eq(adminAuditLog.action, opts.action));
  if (opts.actorId) conds.push(eq(adminAuditLog.actorId, opts.actorId));
  const where = conds.length ? and(...conds) : undefined;

  const [rows, [cnt]] = await Promise.all([
    db
      .select({
        id: adminAuditLog.id,
        actorId: adminAuditLog.actorId,
        actorName: userInfo.username,
        action: adminAuditLog.action,
        targetType: adminAuditLog.targetType,
        targetId: adminAuditLog.targetId,
        summary: adminAuditLog.summary,
        ip: adminAuditLog.ip,
        createdAt: adminAuditLog.createdAt,
      })
      .from(adminAuditLog)
      .leftJoin(userInfo, eq(adminAuditLog.actorId, userInfo.id))
      .where(where)
      .orderBy(desc(adminAuditLog.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ n: sql<number>`count(*)` }).from(adminAuditLog).where(where),
  ]);

  return {
    items: rows.map((r) => ({
      ...r,
      actorName: r.actorName ?? `#${r.actorId}`,
      targetId: r.targetId ?? null,
    })),
    total: Number(cnt?.n ?? 0),
    page,
    pageSize,
  };
}

export async function listAuditActions(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ action: adminAuditLog.action })
    .from(adminAuditLog)
    .orderBy(asc(adminAuditLog.action));
  return rows.map((r) => r.action);
}

/* ══════════════════════════════════════════════════════════════
 * 管理员白名单 / 用户组
 * ══════════════════════════════════════════════════════════════ */

export interface AdminUserRow {
  userId: number;
  username: string;
  title: string;
  status: string;
  createdAt: Date;
  groups: Array<{ id: number; name: string; isSystem: boolean }>;
}

export async function listAdmins(): Promise<AdminUserRow[]> {
  const rows = await db
    .select({
      userId: adminUser.userId,
      username: userInfo.username,
      title: adminUser.title,
      status: adminUser.status,
      createdAt: adminUser.createdAt,
    })
    .from(adminUser)
    .innerJoin(userInfo, eq(adminUser.userId, userInfo.id))
    .orderBy(asc(adminUser.createdAt));
  const members = await db
    .select({
      userId: adminGroupMember.userId,
      groupId: adminGroup.id,
      groupName: adminGroup.name,
      isSystem: adminGroup.isSystem,
    })
    .from(adminGroupMember)
    .innerJoin(adminGroup, eq(adminGroupMember.groupId, adminGroup.id));
  const byUser = new Map<number, Array<{ id: number; name: string; isSystem: boolean }>>();
  for (const m of members) {
    if (!byUser.has(m.userId)) byUser.set(m.userId, []);
    byUser.get(m.userId)!.push({ id: m.groupId, name: m.groupName, isSystem: m.isSystem === 1 });
  }
  return rows.map((r) => ({ ...r, groups: byUser.get(r.userId) ?? [] }));
}

export async function searchUsersByUsername(q: string, limit = 8) {
  const kw = q.trim();
  if (!kw) return [];
  return db
    .select({ id: userInfo.id, username: userInfo.username, status: userInfo.status })
    .from(userInfo)
    .where(like(userInfo.username, `%${kw}%`))
    .orderBy(asc(userInfo.id))
    .limit(limit);
}

export interface AdminGroupRow {
  id: number;
  name: string;
  description: string;
  isSystem: boolean;
  members: Array<{ userId: number; username: string }>;
  permissions: string[];
}

export async function listGroupsWithData(): Promise<AdminGroupRow[]> {
  const [groups, members, perms] = await Promise.all([
    db.select().from(adminGroup).orderBy(asc(adminGroup.id)),
    db
      .select({
        groupId: adminGroupMember.groupId,
        userId: adminGroupMember.userId,
        username: userInfo.username,
      })
      .from(adminGroupMember)
      .innerJoin(userInfo, eq(adminGroupMember.userId, userInfo.id)),
    db
      .select({ groupId: adminGroupPermission.groupId, permission: adminGroupPermission.permission })
      .from(adminGroupPermission),
  ]);
  return groups.map((g) => ({
    id: g.id,
    name: g.name,
    description: g.description,
    isSystem: g.isSystem === 1,
    members: members
      .filter((m) => m.groupId === g.id)
      .map((m) => ({ userId: m.userId, username: m.username })),
    permissions: perms.filter((p) => p.groupId === g.id).map((p) => p.permission),
  }));
}
