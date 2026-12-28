/**
 * 活动系统 DAL —— 活动 / 新闻公开读路径（服务端组件调用）。
 *
 * 读路径（本期）：
 *   getEventsPageData — 活动页一次取齐：主推 + 侧栏 + 往期 + 新闻（含分类计数）
 *
 * 约定：
 *   - 公开读一律过滤 status = 'published'（draft / archived 不出现）；
 *   - 时间列 datetime(3) = UTC+8 墙钟（lib/db/time.ts）：
 *     比较 phase 用伪 UTC Date（nowCst() vs 库值），
 *     传给客户端的倒计时用真实 epoch（伪 UTC ms - CST_OFFSET_MS）；
 *   - 活动展示状态（upcoming / active / ended）由时间窗口派生，不落库；
 *   - 写路径（后台 CRUD / 投稿 / 投票）见 events_system.md §五，本期不实现。
 */

import { cacheLife, cacheTag } from "next/cache";
import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { eventActivity, eventNews } from "../db/schema";
import type { DbEventActivity, DbEventNews } from "../db/schema";
import { CST_OFFSET_MS, nowCst } from "../db/time";
import {
  CURRENT_SEASON,
  NEWS_CATEGORIES,
  NEWS_PAGE_SIZE,
  PAST_ACTIVITY_LIMIT,
  activityCategoryLabel,
  newsCategoryLabel,
} from "./constants";
import type { ActivityPhase } from "./constants";
import type {
  ActivityView,
  EventsPageData,
  NewsCategoryCount,
  NewsView,
} from "./types";

/* ── 时间工具（伪 UTC Date → 展示串 / 真实 epoch） ─────────── */

function iso(d: Date): string {
  return d.toISOString();
}

/** 伪 UTC Date → "01.09 23:59"（UTC+8 墙钟，展示用） */
function fmtMonthDayTime(d: Date): string {
  return iso(d).slice(5, 16).replace("-", ".").replace("T", " ");
}

/** 伪 UTC Date → "01.09"（仅日期） */
function fmtMonthDay(d: Date): string {
  return iso(d).slice(5, 10).replace("-", ".");
}

/** 伪 UTC Date → "2026.12.28" */
function fmtDateDot(d: Date): string {
  return iso(d).slice(0, 10).replaceAll("-", ".");
}

/** 伪 UTC Date → 真实 epoch 毫秒（客户端倒计时用） */
function realMs(d: Date): number {
  return d.getTime() - CST_OFFSET_MS;
}

/** 展示状态派生：now < start = 即将开始；now > end = 已结束；其余 = 进行中 */
function phaseOf(startAt: Date, endAt: Date, now: Date): ActivityPhase {
  const t = now.getTime();
  if (t < startAt.getTime()) return "upcoming";
  if (t > endAt.getTime()) return "ended";
  return "active";
}

/* ── 行 → 视图 ────────────────────────────────────────────── */

export function toActivityView(row: DbEventActivity, now: Date): ActivityView {
  const endAtMs = realMs(row.endAt);
  const nowRealMs = realMs(now);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    kicker: row.kicker,
    category: row.category,
    categoryLabel: activityCategoryLabel(row.category),
    summary: row.summary,
    description: row.description ?? "",
    reward: row.reward,
    phase: phaseOf(row.startAt, row.endAt, now),
    isFeatured: row.isFeatured === 1,
    sortOrder: row.sortOrder,
    startAtMs: realMs(row.startAt),
    endAtMs,
    remainingMs: endAtMs - nowRealMs,
    startLabel: fmtMonthDayTime(row.startAt),
    endLabel: fmtMonthDayTime(row.endAt),
    startDateLabel: fmtMonthDay(row.startAt),
    endDateLabel: fmtMonthDay(row.endAt),
    coverImage: row.coverImage,
    coverAlt: row.coverAlt,
    ctaLabel: row.ctaLabel,
    ctaHref: row.ctaHref,
    secondaryLabel: row.secondaryLabel,
    secondaryHref: row.secondaryHref,
    submissionCount: row.submissionCount,
  };
}

export function toNewsView(row: DbEventNews): NewsView {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    categoryLabel: newsCategoryLabel(row.category),
    excerpt: row.excerpt,
    content: row.content ?? "",
    coverImage: row.coverImage,
    coverAlt: row.coverAlt,
    source: row.source,
    sourceUrl: row.sourceUrl,
    isPinned: row.isPinned === 1,
    publishedAtMs: realMs(row.publishedAt),
    day: iso(row.publishedAt).slice(8, 10),
    yearMonth: iso(row.publishedAt).slice(0, 7).replace("-", "."),
    dateLabel: fmtDateDot(row.publishedAt),
  };
}

/* ── 公开读路径 ───────────────────────────────────────────── */

/**
 * 活动页数据（一次取齐）。
 * @param now 注入当前时刻（伪 UTC；测试用），默认 nowCst()
 */
export async function getEventsPageData(
  now: Date = nowCst(),
): Promise<EventsPageData> {
  const [activityRows, newsRows, activityCountRows, newsCountRows, newsCatRows] =
    await Promise.all([
      db
        .select()
        .from(eventActivity)
        .where(eq(eventActivity.status, "published"))
        .orderBy(asc(eventActivity.sortOrder), asc(eventActivity.id)),
      db
        .select()
        .from(eventNews)
        .where(eq(eventNews.status, "published"))
        .orderBy(
          desc(eventNews.isPinned),
          desc(eventNews.publishedAt),
          desc(eventNews.id),
        )
        .limit(NEWS_PAGE_SIZE),
      db
        .select({ n: sql<number>`count(*)` })
        .from(eventActivity)
        .where(eq(eventActivity.status, "published")),
      db
        .select({ n: sql<number>`count(*)` })
        .from(eventNews)
        .where(eq(eventNews.status, "published")),
      db
        .select({
          category: eventNews.category,
          n: sql<number>`count(*)`,
        })
        .from(eventNews)
        .where(eq(eventNews.status, "published"))
        .groupBy(eventNews.category),
    ]);

  const activities = activityRows.map((r) => toActivityView(r, now));
  const current = activities
    .filter((a) => a.phase !== "ended")
    .sort((a, b) => {
      // 进行中在前、即将开始在后；同状态按 sort_order（数组已按 sort 升序，稳定排序保序）
      if (a.phase !== b.phase) return a.phase === "active" ? -1 : 1;
      return a.sortOrder - b.sortOrder;
    });
  const featured =
    current.find((a) => a.isFeatured) ?? current[0] ?? null;
  const side = current.filter((a) => a !== featured).slice(0, 2);
  const past = activities
    .filter((a) => a.phase === "ended")
    .sort((a, b) => b.endAtMs - a.endAtMs)
    .slice(0, PAST_ACTIVITY_LIMIT);

  const news = newsRows.map(toNewsView);
  const catCount = new Map<string, number>(
    newsCatRows.map((r) => [r.category, Number(r.n)]),
  );
  const newsCategoryCounts: NewsCategoryCount[] = NEWS_CATEGORIES.map((c) => ({
    key: c.key,
    label: c.label,
    count: catCount.get(c.key) ?? 0,
  }));

  // 刊头「更新于」= 已发布内容里最新的日期（新闻发布时间 / 活动更新时间取大者）
  const latestNewsMs = news.reduce(
    (max, n) => Math.max(max, n.publishedAtMs),
    0,
  );
  const latestActivityMs = activityRows.reduce(
    (max, r) => Math.max(max, realMs(r.updatedAt)),
    0,
  );
  const latestMs = Math.max(latestNewsMs, latestActivityMs);
  const updatedLabel = latestMs
    ? fmtDateDot(new Date(latestMs + CST_OFFSET_MS))
    : "";

  return {
    featured,
    side,
    past,
    activityTotal: Number(activityCountRows[0]?.n ?? 0),
    phaseCounts: {
      active: activities.filter((a) => a.phase === "active").length,
      upcoming: activities.filter((a) => a.phase === "upcoming").length,
      ended: activities.filter((a) => a.phase === "ended").length,
    },
    newsTotal: Number(newsCountRows[0]?.n ?? 0),
    news,
    newsCategoryCounts,
    updatedLabel,
    season: CURRENT_SEASON,
  };
}

/* ── 公开页缓存读路径（admin_system.md §6.3，Q1 方案 B） ─────────
 *
 * "use cache" + cacheTag("events") + cacheLife：
 *   - 命中缓存时公开页请求 0 条 SQL；每 revalidate(300s) 后台刷新一次；
 *   - 后台审核通过 / 上线 / 下线后 Server Action 调 updateTag("events") 立即失效；
 *   - 活动阶段（进行中/即将开始/已结束）在缓存填充时刻计算，最多滞后 revalidate；
 *     倒计时由客户端按 endAtMs 自算，不受缓存影响；
 *   - 预览 / 后台列表不走本函数（直查库），草稿内容不会进入公开缓存。
 */
export async function getEventsPageDataCached(): Promise<EventsPageData> {
  "use cache";
  cacheTag("events");
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  return getEventsPageData();
}
