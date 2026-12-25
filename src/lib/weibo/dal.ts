/**
 * 论坛（原微博）DAL —— 主题列表 / 主题详情 / 楼层 / 发帖 / 回复 / 点赞 / 转发 / 关注 / 搜索。
 *
 * 'use server' — Server Actions（actions/weibo.ts）直接调用；页面直接消费。
 * "use server" 文件只能导出 async 函数（TS71011）→ 类型全在 types.ts。
 *
 * 读路径：
 *   getThreads      — 主题列表（分页；分类/标签/作者/转发过滤；置顶 + 最后回复排序）
 *   getPost         — 单主题（public OR own-private）+ viewer 互动状态
 *   getFloors       — 楼层列表（分页；floor ASC）
 *   getTopicBySlug  — 标签头（/topic/<slug>）
 *   getUserProfile  — 个人主页头（isFollowing + stats）
 *   getFollowList / getFollowerList — 关注 / 粉丝（游标）
 *   searchThreads / searchUsers     — 搜索（分页）
 *
 * 写路径：
 *   createPost      — 发主题（title/category/content/tags + 配图 + @提及/标签落库）
 *   createComment   — 回复（事务内分配 floor；更新 comment_count / last_reply_at / last_reply_user_id）
 *   toggleLike      — 点赞 toggle（uk_like 去重；like_count ±1）
 *   createRepost    — 转发 = 生成一条新主题（repost_of_id 自引用；原主题 repost_count+1）
 *   deletePost      — 软删（author-only）
 *   toggleFollow    — 关注/取关（UNIQUE + stat 计数）
 *
 * 约定：
 *   - id = int unsigned；时间列 datetime(3) = UTC+8 墙钟（lib/db/time.ts；展示 fmtCst）
 *   - 软删过滤 deleted_at IS NULL；可见性 public OR own-private；计数写时 ±1（GREATEST 防负）
 */

"use server";

import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  lt,
  or,
  sql,
} from "drizzle-orm";
import { db } from "../db";
import { fmtCst, nowCst } from "../db/time";
import { isAvatarUrl, resolveAvatar } from "../avatar";
import {
  userInfo,
  vblogComment,
  vblogMention,
  vblogPost,
  vblogPostImage,
  vblogPostLike,
  vblogPostTopic,
  vblogTopic,
  vblogUserFollow,
  vblogUserFollowStat,
  type PostVisibility,
} from "../db/schema";
import {
  COMMENT_MAX_CHARS,
  FLOOR_PAGE_SIZE,
  POST_MAX_CHARS,
  REPOST_MAX_CHARS,
  TAG_MAX_COUNT,
  THREAD_PAGE_SIZE,
  TITLE_MAX_CHARS,
  TITLE_MIN_CHARS,
  isValidCategory,
} from "./constants";
import { normalizeTagWord, parseContent, topicName, topicSlug } from "./parse";
import type {
  AuthorRow,
  CreateCommentInput,
  CreateCommentResult,
  CreatePostInput,
  CreatePostResult,
  CreateRepostInput,
  CreateRepostResult,
  DeletePostResult,
  FeedComment,
  FeedPost,
  FloorsResult,
  FollowListResult,
  PostRow,
  ProfileResult,
  SearchUsersResult,
  ThreadListResult,
  ThreadSummary,
  ToggleFollowResult,
  ToggleLikeResult,
  UserProfile,
} from "./types";

/**
 * 事务句柄（db.transaction 回调的 tx；与 db 同接口，仅 execute/select 等）。
 * 写路径全部走 db.transaction（vblog_system.md D17「计数 = ACID 事务」）。
 */
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/* ── 通用：可见性门（S2：public OR own-private） ───────────── */

function visibilityGate(viewer: number) {
  return viewer > 0
    ? or(
        eq(vblogPost.visibility, "public"),
        and(eq(vblogPost.visibility, "private"), eq(vblogPost.userId, viewer)),
      )
    : eq(vblogPost.visibility, "public");
}

/* ── 主题列表（/forum、/topic、/search、个人主页） ─────────── */

/**
 * 主题列表（分页）：
 * - 过滤：软删 / 可见性 / 分类 / 标签 / 作者 / 转发原帖；
 * - 排序：置顶优先；sort="last"（默认）按 last_reply_at DESC；"new" 按 created_at DESC；
 * - 返回 total / page / pageCount（页码分页）。
 */
export async function getThreads(opts: {
  viewerId?: number;
  category?: string;
  tagId?: number;
  userId?: number;
  repostOfId?: number;
  sort?: "last" | "new";
  page?: number;
  limit?: number;
}): Promise<ThreadListResult> {
  const viewer = opts.viewerId ?? 0;
  const limit = Math.min(Math.max(opts.limit ?? THREAD_PAGE_SIZE, 1), 50);
  const page = Math.max(1, Math.floor(opts.page ?? 1));

  const conds = [isNull(vblogPost.deletedAt), visibilityGate(viewer)];
  if (opts.category) conds.push(eq(vblogPost.category, opts.category));
  if (opts.userId !== undefined) conds.push(eq(vblogPost.userId, opts.userId));
  if (opts.repostOfId !== undefined) {
    conds.push(eq(vblogPost.repostOfId, opts.repostOfId));
  }
  if (opts.tagId !== undefined) {
    const ptRows = await db
      .select({ postId: vblogPostTopic.postId })
      .from(vblogPostTopic)
      .where(eq(vblogPostTopic.topicId, opts.tagId));
    const postIds = ptRows.map((r) => r.postId);
    if (postIds.length === 0) {
      return { threads: [], total: 0, page, pageCount: 1 };
    }
    conds.push(inArray(vblogPost.id, postIds));
  }

  const where = and(...conds);
  const sortOrder =
    opts.sort === "new"
      ? [desc(vblogPost.createdAt), desc(vblogPost.id)]
      : [desc(vblogPost.lastReplyAt), desc(vblogPost.id)];

  const [countRows, rows] = await Promise.all([
    db.select({ n: sql<number>`COUNT(*)` }).from(vblogPost).where(where),
    db
      .select()
      .from(vblogPost)
      .where(where)
      .orderBy(desc(vblogPost.isPinned), ...sortOrder)
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const total = Number(countRows[0]?.n ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const threads = await hydrateThreads(rows);
  return { threads, total, page, pageCount };
}

/** PostRow[] → ThreadSummary[]（作者 / 标签 / 最后回复人批量 hydrate） */
async function hydrateThreads(rows: PostRow[]): Promise<ThreadSummary[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const authorIds = [...new Set(rows.map((r) => r.userId))];
  const lastReplyIds = [
    ...new Set(
      rows
        .map((r) => r.lastReplyUserId)
        .filter((x): x is number => x !== null),
    ),
  ];

  const [authors, ptRows, lastReplyUsers] = await Promise.all([
    hydrateAuthors(authorIds),
    db
      .select({ postId: vblogPostTopic.postId, topicId: vblogPostTopic.topicId })
      .from(vblogPostTopic)
      .where(inArray(vblogPostTopic.postId, ids)),
    lastReplyIds.length > 0
      ? db
          .select({ id: userInfo.id, username: userInfo.username })
          .from(userInfo)
          .where(inArray(userInfo.id, lastReplyIds))
      : Promise.resolve([] as Array<{ id: number; username: string }>),
  ]);

  const topicIds = [...new Set(ptRows.map((x) => x.topicId))];
  const topicRows =
    topicIds.length > 0
      ? await db.select().from(vblogTopic).where(inArray(vblogTopic.id, topicIds))
      : [];
  const topicMap = new Map(topicRows.map((t) => [t.id, t]));
  const lastReplyMap = new Map(lastReplyUsers.map((u) => [u.id, u.username]));

  return rows.map((r) => {
    const a = authors.get(r.userId);
    return {
      id: r.id,
      title: r.title,
      category: r.category,
      tags: ptRows
        .filter((pt) => pt.postId === r.id)
        .map((pt) => {
          const t = topicMap.get(pt.topicId);
          return t
            ? { id: t.id, name: t.name, slug: t.slug }
            : { id: pt.topicId, name: "?", slug: "?" };
        }),
      author: {
        userId: r.userId,
        username: a?.username ?? "?",
        vblogId: a?.vblogId ?? "",
        avatar: a?.avatar ?? null,
      },
      counts: {
        comment: r.commentCount,
        like: r.likeCount,
        repost: r.repostCount,
      },
      imageCount: r.imageCount,
      isPinned: r.isPinned === 1,
      isLocked: r.isLocked === 1,
      visibility: r.visibility as PostVisibility,
      repostOfId: r.repostOfId,
      createdAt: r.createdAt,
      createdAtLabel: fmtCst(r.createdAt),
      lastReplyAt: r.lastReplyAt,
      lastReplyAtLabel: fmtCst(r.lastReplyAt),
      lastReplyUserId: r.lastReplyUserId,
      lastReplyUsername:
        r.lastReplyUserId !== null
          ? lastReplyMap.get(r.lastReplyUserId) ?? null
          : null,
    };
  });
}

/* ── 单主题（/forum/[id] 主楼） ───────────────────────────── */

/**
 * 单主题：viewer>0 时 public + own-private；viewer=0 只 public。
 * 软删 → null；私有非作者 → null（详情页 404 语义）。
 */
export async function getPost(
  postId: number,
  viewer: number | null | undefined,
): Promise<FeedPost | null> {
  const rows = await db
    .select()
    .from(vblogPost)
    .where(eq(vblogPost.id, postId))
    .limit(1);
  const row = rows[0];
  if (!row || row.deletedAt) return null;

  const v = viewer ?? 0;
  const visible = row.visibility === "public" || (v > 0 && row.userId === v);
  if (!visible) return null;

  const posts = await hydratePosts([row], v);
  return posts[0] ?? null;
}

/* ── 楼层列表（/forum/[id]?page=） ─────────────────────────── */

/**
 * 某主题的楼层（分页；floor ASC；软删过滤）。
 * total = 有效楼层数；pageCount = ceil(total / limit)（至少 1）。
 */
export async function getFloors(opts: {
  postId: number;
  page?: number;
  limit?: number;
}): Promise<FloorsResult> {
  const limit = Math.min(Math.max(opts.limit ?? FLOOR_PAGE_SIZE, 1), 50);
  const page = Math.max(1, Math.floor(opts.page ?? 1));

  const where = and(
    eq(vblogComment.postId, opts.postId),
    isNull(vblogComment.deletedAt),
  );

  const [countRows, rows] = await Promise.all([
    db.select({ n: sql<number>`COUNT(*)` }).from(vblogComment).where(where),
    db
      .select()
      .from(vblogComment)
      .where(where)
      .orderBy(asc(vblogComment.floor), asc(vblogComment.id))
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const total = Number(countRows[0]?.n ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const comments = await hydrateComments(rows);
  return { comments, total, page, pageCount };
}

/* ── 个人主页（/u/<vblogId>） ─────────────────────────────── */

export async function getUserProfile(
  vblogId: string,
  viewerId?: number,
): Promise<ProfileResult | null> {
  const uRows = await db
    .select({
      id: userInfo.id,
      username: userInfo.username,
      vblogId: userInfo.vblogId,
      extra: userInfo.extra,
    })
    .from(userInfo)
    .where(eq(userInfo.vblogId, vblogId))
    .limit(1);
  const u = uRows[0];
  if (!u) return null;

  const extra = u.extra as Record<string, unknown> | null;
  const rawAvatar = extra?.avatar ? String(extra.avatar) : null;
  const user: UserProfile = {
    id: u.id,
    username: u.username,
    vblogId: u.vblogId,
    // 读侧归一：旧 dataURL 懒转成静态 URL（已 URL 原样返回）
    avatar:
      rawAvatar && isAvatarUrl(rawAvatar)
        ? rawAvatar
        : await resolveAvatar(u.id, rawAvatar),
    bio: extra?.bio ? String(extra.bio) : null,
    postCount: 0, // 下方补
  };

  /* postCount：public + 未删（COUNT；S2 可见性 = 主页只展示 public） */
  const [pc] = await db
    .select({ n: sql<number>`COUNT(*)` })
    .from(vblogPost)
    .where(
      and(
        eq(vblogPost.userId, u.id),
        eq(vblogPost.visibility, "public"),
        isNull(vblogPost.deletedAt),
      ),
    );
  user.postCount = Number(pc?.n ?? 0);

  /* stats：vblog_user_follow_stat（行缺失 = 0） */
  const [stat] = await db
    .select({
      followCount: vblogUserFollowStat.followCount,
      followerCount: vblogUserFollowStat.followerCount,
    })
    .from(vblogUserFollowStat)
    .where(eq(vblogUserFollowStat.userId, u.id))
    .limit(1);

  /* isFollowing：viewer → target（自看 = false） */
  const v = viewerId ?? 0;
  let isFollowing = false;
  if (v > 0 && v !== u.id) {
    const [f] = await db
      .select({ id: vblogUserFollow.id })
      .from(vblogUserFollow)
      .where(
        and(
          eq(vblogUserFollow.followerId, v),
          eq(vblogUserFollow.followeeId, u.id),
        ),
      )
      .limit(1);
    isFollowing = !!f;
  }

  return {
    user,
    isFollowing,
    stats: {
      postCount: user.postCount,
      followCount: stat?.followCount ?? 0,
      followerCount: stat?.followerCount ?? 0,
    },
  };
}

/* ── 标签页（/topic/<slug>） ──────────────────────────────── */

export async function getTopicBySlug(
  slug: string,
): Promise<{ id: number; name: string; slug: string; postCount: number } | null> {
  const rows = await db
    .select({
      id: vblogTopic.id,
      name: vblogTopic.name,
      slug: vblogTopic.slug,
      postCount: vblogTopic.postCount,
    })
    .from(vblogTopic)
    .where(eq(vblogTopic.slug, slug))
    .limit(1);
  const t = rows[0];
  if (!t) return null;
  return { id: t.id, name: t.name, slug: t.slug, postCount: Number(t.postCount) };
}

/* ── 关注 / 取关 ──────────────────────────────────────────── */

export async function toggleFollow(
  followerId: number,
  followeeId: number,
): Promise<ToggleFollowResult> {
  if (followerId === followeeId) {
    return { ok: false, following: false, error: "self" };
  }

  // 事务化：关系行 + 两侧 stat 计数同生同灭（D17 ACID）。
  return db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: vblogUserFollow.id })
      .from(vblogUserFollow)
      .where(
        and(
          eq(vblogUserFollow.followerId, followerId),
          eq(vblogUserFollow.followeeId, followeeId),
        ),
      )
      .limit(1);

    if (existing[0]) {
      await tx
        .delete(vblogUserFollow)
        .where(
          and(
            eq(vblogUserFollow.followerId, followerId),
            eq(vblogUserFollow.followeeId, followeeId),
          ),
        );
      await bumpFollowStat(tx, followerId, "followCount", -1);
      await bumpFollowStat(tx, followeeId, "followerCount", -1);
      return { ok: true, following: false };
    }

    try {
      await tx.insert(vblogUserFollow).values({ followerId, followeeId });
    } catch (e) {
      if (errCode(e) !== "ER_DUP_ENTRY") throw e;
      return { ok: true, following: true };
    }

    await bumpFollowStat(tx, followerId, "followCount", +1);
    await bumpFollowStat(tx, followeeId, "followerCount", +1);
    return { ok: true, following: true };
  });
}

/** 沿 cause 链取 mysql2 错误码（ER_DUP_ENTRY 等）。 */
function errCode(e: unknown): string {
  let code = "";
  let cur: unknown = e;
  for (let d = 0; cur && d < 5; d += 1) {
    const c = cur as { code?: string; cause?: unknown };
    if (typeof c.code === "string") code = c.code;
    cur = c.cause;
  }
  return code;
}

async function bumpFollowStat(
  tx: Tx,
  userId: number,
  col: "followCount" | "followerCount",
  delta: 1 | -1,
): Promise<void> {
  const colName = col === "followCount" ? "follow_count" : "follower_count";
  const sign = delta > 0 ? "+" : "-";
  await tx.execute(sql`
    INSERT INTO ${vblogUserFollowStat} (user_id, ${sql.raw(colName)})
    VALUES (${userId}, 1)
    ON DUPLICATE KEY UPDATE
      ${sql.raw(colName)} =
        GREATEST(${sql.raw(colName)} ${sql.raw(sign)} 1, 0)
  `);
}

/* ── 关注 / 粉丝列表（游标 id DESC） ──────────────────────── */

export async function getFollowList(
  meId: number,
  opts?: { cursor?: number; limit?: number },
): Promise<FollowListResult> {
  const limit = Math.min(Math.max(opts?.limit ?? 20, 1), 50);
  const cursorCond =
    opts?.cursor !== undefined ? lt(vblogUserFollow.id, opts.cursor) : undefined;

  const rows = await db
    .select({
      id: vblogUserFollow.id,
      userId: vblogUserFollow.followeeId,
      username: userInfo.username,
      vblogId: userInfo.vblogId,
      extra: userInfo.extra,
      createdAt: vblogUserFollow.createdAt,
    })
    .from(vblogUserFollow)
    .innerJoin(userInfo, eq(userInfo.id, vblogUserFollow.followeeId))
    .where(
      and(
        eq(vblogUserFollow.followerId, meId),
        ...(cursorCond ? [cursorCond] : []),
      ),
    )
    .orderBy(desc(vblogUserFollow.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore && page.length > 0 ? page[page.length - 1].id : null;

  return { users: await Promise.all(page.map(toFollowUserItem)), nextCursor };
}

export async function getFollowerList(
  meId: number,
  opts?: { cursor?: number; limit?: number },
): Promise<FollowListResult> {
  const limit = Math.min(Math.max(opts?.limit ?? 20, 1), 50);
  const cursorCond =
    opts?.cursor !== undefined ? lt(vblogUserFollow.id, opts.cursor) : undefined;

  const rows = await db
    .select({
      id: vblogUserFollow.id,
      userId: vblogUserFollow.followerId,
      username: userInfo.username,
      vblogId: userInfo.vblogId,
      extra: userInfo.extra,
      createdAt: vblogUserFollow.createdAt,
    })
    .from(vblogUserFollow)
    .innerJoin(userInfo, eq(userInfo.id, vblogUserFollow.followerId))
    .where(
      and(
        eq(vblogUserFollow.followeeId, meId),
        ...(cursorCond ? [cursorCond] : []),
      ),
    )
    .orderBy(desc(vblogUserFollow.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore && page.length > 0 ? page[page.length - 1].id : null;

  return { users: await Promise.all(page.map(toFollowUserItem)), nextCursor };
}

async function toFollowUserItem(r: {
  userId: number;
  username: string;
  vblogId: string;
  extra: unknown;
  createdAt: Date;
}): Promise<import("./types").FollowUserItem> {
  const extra = r.extra as Record<string, unknown> | null;
  const rawAvatar = extra?.avatar ? String(extra.avatar) : null;
  return {
    userId: r.userId,
    username: r.username,
    vblogId: r.vblogId,
    avatar:
      rawAvatar && isAvatarUrl(rawAvatar)
        ? rawAvatar
        : await resolveAvatar(r.userId, rawAvatar),
    bio: extra?.bio ? String(extra.bio) : null,
    createdAt: r.createdAt,
    createdAtLabel: fmtCst(r.createdAt),
  };
}

/* ── 搜索（/search?q=） ───────────────────────────────────── */

/** 搜索主题：标题 OR 正文 LIKE（分页；置顶 + 最后回复倒序） */
export async function searchThreads(
  q: string,
  viewerId?: number,
  opts?: { page?: number; limit?: number },
): Promise<ThreadListResult> {
  const viewer = viewerId ?? 0;
  const limit = Math.min(Math.max(opts?.limit ?? THREAD_PAGE_SIZE, 1), 50);
  const page = Math.max(1, Math.floor(opts?.page ?? 1));
  const query = q.trim();
  if (!query) return { threads: [], total: 0, page, pageCount: 1 };

  const like = `%${query.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  const where = and(
    or(
      sql`${vblogPost.title} LIKE ${like} ${sql.raw("ESCAPE '\\\\'")}`,
      sql`${vblogPost.content} LIKE ${like} ${sql.raw("ESCAPE '\\\\'")}`,
    ),
    isNull(vblogPost.deletedAt),
    visibilityGate(viewer),
  );

  const [countRows, rows] = await Promise.all([
    db.select({ n: sql<number>`COUNT(*)` }).from(vblogPost).where(where),
    db
      .select()
      .from(vblogPost)
      .where(where)
      .orderBy(
        desc(vblogPost.isPinned),
        desc(vblogPost.lastReplyAt),
        desc(vblogPost.id),
      )
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const total = Number(countRows[0]?.n ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / limit));
  return { threads: await hydrateThreads(rows), total, page, pageCount };
}

/** 搜索用户（username LIKE；分页） */
export async function searchUsers(
  q: string,
  opts?: { page?: number; limit?: number },
): Promise<SearchUsersResult> {
  const limit = Math.min(Math.max(opts?.limit ?? 20, 1), 50);
  const page = Math.max(1, Math.floor(opts?.page ?? 1));
  const query = q.trim();
  if (!query) return { users: [], total: 0, page, pageCount: 1 };

  const like = `%${query.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  const where = sql`${userInfo.username} LIKE ${like} ${sql.raw("ESCAPE '\\\\'")}`;

  const [countRows, rows] = await Promise.all([
    db.select({ n: sql<number>`COUNT(*)` }).from(userInfo).where(where),
    db
      .select({
        id: userInfo.id,
        username: userInfo.username,
        vblogId: userInfo.vblogId,
        extra: userInfo.extra,
      })
      .from(userInfo)
      .where(where)
      .orderBy(desc(userInfo.id))
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const total = Number(countRows[0]?.n ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const users = await Promise.all(
    rows.map(async (r) => {
      const extra = r.extra as Record<string, unknown> | null;
      const rawAvatar = extra?.avatar ? String(extra.avatar) : null;
      return {
        userId: r.id,
        username: r.username,
        vblogId: r.vblogId,
        avatar:
          rawAvatar && isAvatarUrl(rawAvatar)
            ? rawAvatar
            : await resolveAvatar(r.id, rawAvatar),
        bio: extra?.bio ? String(extra.bio) : null,
      };
    }),
  );
  return { users, total, page, pageCount };
}

/* ── 软删（作者本人） ─────────────────────────────────────── */

export async function deletePost(
  postId: number,
  userId: number,
): Promise<DeletePostResult> {
  const rows = await db
    .select({
      id: vblogPost.id,
      userId: vblogPost.userId,
      deletedAt: vblogPost.deletedAt,
      repostOfId: vblogPost.repostOfId,
    })
    .from(vblogPost)
    .where(eq(vblogPost.id, postId))
    .limit(1);
  const post = rows[0];
  if (!post) return { ok: false, deleted: false, error: "not-found" };
  if (post.userId !== userId) {
    return { ok: false, deleted: false, error: "not-author" };
  }
  if (post.deletedAt) return { ok: true, deleted: false };

  await db.transaction(async (tx) => {
    await tx
      .update(vblogPost)
      .set({ deletedAt: nowCst() })
      .where(eq(vblogPost.id, postId));

    /* 转发行删除 → 原博 repost_count-1（GREATEST 防负；原博已删则跳过） */
    if (post.repostOfId !== null) {
      await tx
        .update(vblogPost)
        .set({ repostCount: sql`GREATEST(${vblogPost.repostCount} - 1, 0)` })
        .where(
          and(eq(vblogPost.id, post.repostOfId), isNull(vblogPost.deletedAt)),
        );
    }
  });

  return { ok: true, deleted: true };
}

/* ── 发主题 ───────────────────────────────────────────────── */

/**
 * 发主题：vblog_post 行 + vblog_post_image + parseContent（@提及 / #话题#）
 * + 显式标签（0–3）→ vblog_mention / vblog_topic / vblog_post_topic。
 */
export async function createPost(
  input: CreatePostInput,
): Promise<CreatePostResult> {
  const title = input.title.trim().replace(/\s+/g, " ");
  if (title.length < TITLE_MIN_CHARS || title.length > TITLE_MAX_CHARS) {
    return {
      ok: false,
      message: `标题需 ${TITLE_MIN_CHARS}–${TITLE_MAX_CHARS} 字（当前 ${title.length}）`,
    };
  }
  if (!isValidCategory(input.category)) {
    return { ok: false, message: "分类不合法" };
  }
  const content = input.content.trim();
  if (content.length === 0 || content.length > POST_MAX_CHARS) {
    return { ok: false, message: `正文 ${content.length} / 上限 ${POST_MAX_CHARS}` };
  }

  const images = (input.images ?? []).filter(Boolean);
  const extraTags = (input.tags ?? [])
    .map((t) => normalizeTagWord(t))
    .filter((t): t is string => t !== null);

  const postId = await db.transaction(async (tx) => {
    const ins = await tx
      .insert(vblogPost)
      .values({
        userId: input.userId,
        title,
        category: input.category,
        content,
        visibility: "public",
        imageCount: images.length,
      })
      .$returningId();
    const id = ins[0].id;

    if (images.length > 0) {
      await tx.insert(vblogPostImage).values(
        images.map((url, i) => ({
          postId: id,
          url,
          thumbUrl: input.thumbUrls?.[i] ?? url,
          sortOrder: i,
        })),
      );
    }

    await attachMentionsAndTags(tx, id, content, extraTags);
    return id;
  });

  return { ok: true, id: postId };
}

/** 正文 @提及 + 标签（正文 #话题# + 显式标签，去重，最多 TAG_MAX_COUNT 个）落库 */
async function attachMentionsAndTags(
  tx: Tx,
  postId: number,
  content: string,
  extraTags: string[] = [],
): Promise<void> {
  const parsed = parseContent(content);

  // vblog_mention（username → user_info.id；查不到跳过）
  if (parsed.mentions.length > 0) {
    const users = await tx
      .select({ id: userInfo.id, username: userInfo.username })
      .from(userInfo)
      .where(inArray(userInfo.username, parsed.mentions));
    const byName = new Map(users.map((u) => [u.username, u.id]));
    const rows = parsed.mentions
      .map((name) => ({ postId, userId: byName.get(name) ?? null }))
      .filter((m): m is { postId: number; userId: number } => m.userId !== null);
    if (rows.length > 0) await tx.insert(vblogMention).values(rows);
  }

  // 标签：正文 #话题#（裸词）+ 显式标签（裸词）→ 去重，最多 3 个
  const words = [
    ...new Set(
      [...parsed.topics, ...extraTags].filter(
        (w) => w.length >= 1 && w.length <= 32,
      ),
    ),
  ].slice(0, TAG_MAX_COUNT);
  if (words.length === 0) return;

  const names = words.map(topicName); // '#词#'
  const existing = await tx
    .select({ id: vblogTopic.id, name: vblogTopic.name })
    .from(vblogTopic)
    .where(inArray(vblogTopic.name, names));
  const byName = new Map(existing.map((t) => [t.name, t.id]));

  const missing = names.filter((n) => !byName.has(n));
  if (missing.length > 0) {
    await tx.insert(vblogTopic).values(
      missing.map((n) => ({
        name: n,
        slug: topicSlug(n.slice(1, -1)),
      })),
    );
    const fresh = await tx
      .select({ id: vblogTopic.id, name: vblogTopic.name })
      .from(vblogTopic)
      .where(inArray(vblogTopic.name, missing));
    for (const t of fresh) byName.set(t.name, t.id);
  }
  const ptRows = names
    .map((n) => ({ postId, topicId: byName.get(n)! }))
    .filter((r) => r.topicId !== undefined);
  if (ptRows.length > 0) {
    await tx.insert(vblogPostTopic).values(ptRows);
    // 逐标签 +1：批量 SET post_count = post_count + N 会让 WHERE IN 中每行都加 N
    for (const r of ptRows) {
      await tx
        .update(vblogTopic)
        .set({ postCount: sql`GREATEST(${vblogTopic.postCount} + 1, 0)` })
        .where(eq(vblogTopic.id, r.topicId));
    }
  }
}

/* ── 回复（楼层） ─────────────────────────────────────────── */

/**
 * 回复主题：事务内 FOR UPDATE 锁主题行 → floor = comment_count + 1 →
 * 插评论 + comment_count+1 + last_reply_at/last_reply_user_id 更新。
 * 主题不存在/软删/锁定 → false。
 */
export async function createComment(
  input: CreateCommentInput,
): Promise<CreateCommentResult> {
  const content = input.content.trim();
  if (content.length === 0 || content.length > COMMENT_MAX_CHARS) {
    return {
      ok: false,
      message: `回复 ${content.length} / 上限 ${COMMENT_MAX_CHARS}`,
    };
  }

  return db.transaction(async (tx) => {
    const rows = await tx
      .select({
        commentCount: vblogPost.commentCount,
        deletedAt: vblogPost.deletedAt,
        isLocked: vblogPost.isLocked,
      })
      .from(vblogPost)
      .where(eq(vblogPost.id, input.postId))
      .limit(1)
      .for("update");
    const post = rows[0];
    if (!post || post.deletedAt) {
      return { ok: false as const, message: "主题不存在" };
    }
    if (post.isLocked === 1) {
      return { ok: false as const, message: "主题已锁定，暂不可回复" };
    }

    const floor = Number(post.commentCount) + 1;
    const ins = await tx
      .insert(vblogComment)
      .values({
        postId: input.postId,
        floor,
        userId: input.userId,
        content,
      })
      .$returningId();

    await tx
      .update(vblogPost)
      .set({
        commentCount: sql`GREATEST(${vblogPost.commentCount} + 1, 0)`,
        lastReplyAt: nowCst(),
        lastReplyUserId: input.userId,
      })
      .where(eq(vblogPost.id, input.postId));

    return { ok: true as const, id: ins[0].id, floor };
  });
}

/* ── 点赞 toggle ──────────────────────────────────────────── */

export async function toggleLike(
  postId: number,
  userId: number,
): Promise<ToggleLikeResult> {
  const post = await db
    .select({ id: vblogPost.id, deletedAt: vblogPost.deletedAt })
    .from(vblogPost)
    .where(eq(vblogPost.id, postId))
    .limit(1);
  if (!post[0] || post[0].deletedAt) {
    return { ok: false, liked: false, likeCount: 0 };
  }

  const liked = await db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: vblogPostLike.id })
      .from(vblogPostLike)
      .where(
        and(eq(vblogPostLike.postId, postId), eq(vblogPostLike.userId, userId)),
      )
      .limit(1);

    if (existing[0]) {
      await tx
        .delete(vblogPostLike)
        .where(
          and(
            eq(vblogPostLike.postId, postId),
            eq(vblogPostLike.userId, userId),
          ),
        );
      await tx
        .update(vblogPost)
        .set({ likeCount: sql`GREATEST(${vblogPost.likeCount} - 1, 0)` })
        .where(eq(vblogPost.id, postId));
      return false;
    }

    try {
      await tx.insert(vblogPostLike).values({ postId, userId });
      await tx
        .update(vblogPost)
        .set({ likeCount: sql`GREATEST(${vblogPost.likeCount} + 1, 0)` })
        .where(eq(vblogPost.id, postId));
    } catch (e) {
      if (errCode(e) !== "ER_DUP_ENTRY") throw e;
    }
    return true;
  });

  return { ok: true, liked, likeCount: await readLikeCount(postId) };
}

/* ── 转发（生成新主题） ───────────────────────────────────── */

/**
 * 转发 = 生成一条新主题：title = 「转发：<原标题>」（截断 80 字），
 * category 随原主题，content = 转评语，repost_of_id = 原主题；原主题 repost_count+1。
 */
export async function createRepost(
  input: CreateRepostInput,
): Promise<CreateRepostResult> {
  const content = input.content.trim();
  if (content.length === 0 || content.length > REPOST_MAX_CHARS) {
    return {
      ok: false,
      message: `转评语 ${content.length} / 上限 ${REPOST_MAX_CHARS}`,
    };
  }

  const rows = await db
    .select({
      id: vblogPost.id,
      title: vblogPost.title,
      category: vblogPost.category,
      deletedAt: vblogPost.deletedAt,
    })
    .from(vblogPost)
    .where(eq(vblogPost.id, input.postId))
    .limit(1);
  const orig = rows[0];
  if (!orig || orig.deletedAt) {
    return { ok: false, message: "原主题不存在" };
  }

  const title = `转发：${orig.title}`.slice(0, TITLE_MAX_CHARS);

  const id = await db.transaction(async (tx) => {
    const ins = await tx
      .insert(vblogPost)
      .values({
        userId: input.userId,
        title,
        category: orig.category,
        content,
        visibility: "public",
        repostOfId: input.postId,
      })
      .$returningId();
    const newId = ins[0].id;

    await attachMentionsAndTags(tx, newId, content);
    await tx
      .update(vblogPost)
      .set({ repostCount: sql`GREATEST(${vblogPost.repostCount} + 1, 0)` })
      .where(eq(vblogPost.id, input.postId));

    return newId;
  });

  return { ok: true, id };
}

/* ── hydrate ──────────────────────────────────────────────── */

/**
 * hydratePosts：PostRow[] → FeedPost[]（作者/计数/my-interaction/转发原帖/附件）。
 * withRepost=false 时不再嵌套 hydrate 原帖（防自引用链递归）。
 */
async function hydratePosts(
  rows: PostRow[],
  viewer: number,
  withRepost = true,
): Promise<FeedPost[]> {
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const authorIds = [...new Set(rows.map((r) => r.userId))];
  const repostIds = withRepost
    ? [
        ...new Set(
          rows.map((r) => r.repostOfId).filter((x): x is number => x !== null),
        ),
      ]
    : [];

  const authors = await hydrateAuthors(authorIds);

  /* my-interaction 批量 */
  const myLike = new Set<number>();
  const myRepost = new Set<number>();
  const myComment = new Set<number>();
  if (viewer > 0) {
    const [likeRows, repostRows, commentRows] = await Promise.all([
      db
        .select({ postId: vblogPostLike.postId })
        .from(vblogPostLike)
        .where(
          and(
            eq(vblogPostLike.userId, viewer),
            inArray(vblogPostLike.postId, ids),
          ),
        ),
      db
        .select({ repostOfId: vblogPost.repostOfId })
        .from(vblogPost)
        .where(
          and(
            eq(vblogPost.userId, viewer),
            inArray(vblogPost.repostOfId, ids),
          ),
        ),
      db
        .select({ postId: vblogComment.postId })
        .from(vblogComment)
        .where(
          and(
            eq(vblogComment.userId, viewer),
            inArray(vblogComment.postId, ids),
            isNull(vblogComment.deletedAt),
          ),
        ),
    ]);
    for (const r of likeRows) myLike.add(r.postId);
    for (const r of repostRows)
      if (r.repostOfId !== null) myRepost.add(r.repostOfId);
    for (const r of commentRows) myComment.add(r.postId);
  }

  /* repost 原帖（一层；软删原帖 → null） */
  const repostMap = new Map<number, FeedPost>();
  if (repostIds.length > 0) {
    const origRows = await db
      .select()
      .from(vblogPost)
      .where(and(inArray(vblogPost.id, repostIds), isNull(vblogPost.deletedAt)));
    const origPosts = await hydratePosts(origRows, viewer, false);
    for (const p of origPosts) repostMap.set(p.id, p);
  }

  const [imageRows, ptRows, mentionRows] = await Promise.all([
    db.select().from(vblogPostImage).where(inArray(vblogPostImage.postId, ids)),
    db
      .select({ postId: vblogPostTopic.postId, topicId: vblogPostTopic.topicId })
      .from(vblogPostTopic)
      .where(inArray(vblogPostTopic.postId, ids)),
    db
      .select({ postId: vblogMention.postId, userId: vblogMention.userId })
      .from(vblogMention)
      .where(inArray(vblogMention.postId, ids)),
  ]);

  const topicIds = [...new Set(ptRows.map((x) => x.topicId))];
  const topicRows =
    topicIds.length > 0
      ? await db.select().from(vblogTopic).where(inArray(vblogTopic.id, topicIds))
      : [];
  const topicMap = new Map(topicRows.map((t) => [t.id, t]));

  const mentionUserIds = [...new Set(mentionRows.map((m) => m.userId))];
  const mentionUsers = new Map<number, { username: string; vblogId: string }>();
  if (mentionUserIds.length > 0) {
    const ur = await db
      .select({
        id: userInfo.id,
        username: userInfo.username,
        vblogId: userInfo.vblogId,
      })
      .from(userInfo)
      .where(inArray(userInfo.id, mentionUserIds));
    for (const u of ur)
      mentionUsers.set(u.id, { username: u.username, vblogId: u.vblogId });
  }

  return rows.map((r) => {
    const a = authors.get(r.userId);
    const repost =
      withRepost && r.repostOfId !== null
        ? repostMap.get(r.repostOfId) ?? null
        : null;
    return {
      id: r.id,
      title: r.title,
      category: r.category,
      content: r.content,
      visibility: r.visibility as PostVisibility,
      createdAt: r.createdAt,
      createdAtLabel: fmtCst(r.createdAt),
      userId: r.userId,
      username: a?.username ?? "?",
      vblogId: a?.vblogId ?? "",
      avatar: a?.avatar ?? null,
      repostOfId: r.repostOfId,
      isPinned: r.isPinned === 1,
      isLocked: r.isLocked === 1,
      counts: {
        repost: r.repostCount,
        comment: r.commentCount,
        like: r.likeCount,
      },
      likedByMe: myLike.has(r.id),
      repostedByMe: myRepost.has(r.id),
      commentedByMe: myComment.has(r.id),
      images: imageRows
        .filter((im) => im.postId === r.id)
        .sort((x, y) => x.sortOrder - y.sortOrder)
        .map((im) => ({ url: im.url, thumbUrl: im.thumbUrl })),
      topics: ptRows
        .filter((pt) => pt.postId === r.id)
        .map((pt) => {
          const t = topicMap.get(pt.topicId);
          return t
            ? { id: t.id, name: t.name, slug: t.slug }
            : { id: pt.topicId, name: "?", slug: "?" };
        }),
      mentions: mentionRows
        .filter((m) => m.postId === r.id)
        .map((m) => {
          const mu = mentionUsers.get(m.userId);
          return {
            id: m.userId,
            username: mu?.username ?? "?",
            vblogId: mu?.vblogId ?? "",
          };
        }),
      repost,
    };
  });
}

/** hydrateComments：评论行 → FeedComment[]（作者批量；含 floor） */
async function hydrateComments(
  rows: Array<{
    id: number;
    postId: number;
    floor: number;
    userId: number;
    content: string;
    createdAt: Date;
  }>,
): Promise<FeedComment[]> {
  if (rows.length === 0) return [];
  const authors = await hydrateAuthors([...new Set(rows.map((r) => r.userId))]);
  return rows.map((r) => {
    const a = authors.get(r.userId);
    return {
      id: r.id,
      postId: r.postId,
      floor: r.floor,
      content: r.content,
      createdAt: r.createdAt,
      createdAtLabel: fmtCst(r.createdAt),
      userId: r.userId,
      username: a?.username ?? "?",
      vblogId: a?.vblogId ?? "",
      avatar: a?.avatar ?? null,
    };
  });
}

/** 作者批量（id → { username, vblogId, avatar }；avatar = 静态 URL，旧 dataURL 懒迁移） */
async function hydrateAuthors(ids: number[]): Promise<Map<number, AuthorRow>> {
  const map = new Map<number, AuthorRow>();
  if (ids.length === 0) return map;
  const rows = await db
    .select({
      id: userInfo.id,
      username: userInfo.username,
      vblogId: userInfo.vblogId,
      extra: userInfo.extra,
    })
    .from(userInfo)
    .where(inArray(userInfo.id, ids));
  const entries = await Promise.all(
    rows.map(async (u) => {
      const extra = u.extra as Record<string, unknown> | null;
      const rawAvatar = extra?.avatar ? String(extra.avatar) : null;
      const avatar =
        rawAvatar && isAvatarUrl(rawAvatar)
          ? rawAvatar
          : await resolveAvatar(u.id, rawAvatar);
      return [
        u.id,
        { id: u.id, username: u.username, vblogId: u.vblogId, avatar },
      ] as const;
    }),
  );
  for (const [id, author] of entries) map.set(id, author);
  return map;
}

/** 当前 like_count（toggleLike 返回用；主博已删 → 0） */
async function readLikeCount(postId: number): Promise<number> {
  const rows = await db
    .select({ n: vblogPost.likeCount })
    .from(vblogPost)
    .where(eq(vblogPost.id, postId))
    .limit(1);
  return rows[0]?.n ?? 0;
}
