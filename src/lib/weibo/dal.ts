/**
 * 微博 DAL（vblog_system.md §四/§七）。
 *
 * 'use server' — Server Actions（actions/weibo.ts）直接调用；页面直接消费。
 * "use server" 文件只能导出 async 函数（TS71011）→ 类型全在 types.ts。
 *
 * ── V1 读路径 ──
 * getFeed         — 全站 public 流（可见性 = 唯一门槛，S2；follow 留 V3）+ 游标 id DESC（Q2）
 * getPost         — 单条（public OR own-private）+ viewer 互动状态
 * getUserProfile  — 骨架（V3）
 *
 * ── V2 写路径（互动闭环） ──
 * createPost      — 发布（vblog_post + post_image + parseContent 落 mention/topic）
 * createComment   — 评论（≤1000，varchar；comment_count+1，D5/S8，GREATEST 防负）
 * toggleLike      — 点赞 toggle（uk_like 天然去重；like_count ±1；ER_DUP_ENTRY 幂等）
 * createRepost    — 转发（同表自引用行，D7；原博 repost_count+1；转评语 = content）
 * getComments     — 评论列表（软删过滤；游标 id ASC）+ hydrate username/avatar
 * getReposts      — 某原博的转发行（idx_post_repost_of；id DESC）
 *
 * ── 约定（同用户系统） ──
 *   - id = int unsigned；时间列 datetime(3) = UTC+8 墙钟（lib/db/time.ts；展示 fmtCst）
 *   - S3 软删过滤 deleted_at IS NULL；S2 可见性；S8 计数写时 ±1（GREATEST 防负）
 */

"use server";

import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "../db";
import { fmtCst } from "../db/time";
import {
  userInfo,
  vblogComment,
  vblogMention,
  vblogPost,
  vblogPostImage,
  vblogPostLike,
  vblogPostTopic,
  vblogTopic,
  type PostVisibility,
} from "../db/schema";
import {
  COMMENT_MAX_CHARS,
  FEED_COMMENT_PREVIEW,
  FEED_PAGE_SIZE,
  POST_MAX_CHARS,
} from "./constants";
import { parseContent, topicName, topicSlug } from "./parse";
import type {
  AuthorRow,
  CommentsResult,
  CreateCommentInput,
  CreateCommentResult,
  CreatePostInput,
  CreatePostResult,
  CreateRepostInput,
  CreateRepostResult,
  FeedComment,
  FeedPost,
  FeedResult,
  PostRow,
  RepostsResult,
  ToggleLikeResult,
  UserProfile,
} from "./types";

/* ── V0/V1：getFeed（全站 public 流；follow 留 V3） ─────────── */

/**
 * 全站 feed（V1c：可见性 = 唯一门槛）。
 * - viewer = 0（匿名）→ 只看 public；
 * - viewer > 0 → public + 自己的 private（S2：public OR own-private）；
 * - 软删过滤（S3）；游标 = id <= cursor（id DESC，Q2；cursor = 上页末条 id，含本条）。
 * - hydrate：作者 + my-interaction（likedByMe/repostedByMe/commentedByMe，§7.3）
 *   + repost 原博（V2：repostOfId 时 hydrate 原博卡片）。
 */
export async function getFeed(opts: {
  userId?: number;
  cursor?: number;
  limit?: number;
}): Promise<FeedResult> {
  const viewer = opts.userId ?? 0;
  const limit = Math.min(Math.max(opts.limit ?? FEED_PAGE_SIZE, 1), 50);

  const visibilityGate =
    viewer > 0
      ? or(
          eq(vblogPost.visibility, "public"),
          and(eq(vblogPost.visibility, "private"), eq(vblogPost.userId, viewer)),
        )
      : eq(vblogPost.visibility, "public");

  const cursorCond =
    opts.cursor !== undefined ? sql`${vblogPost.id} < ${opts.cursor}` : undefined;

  const rows = await db
    .select()
    .from(vblogPost)
    .where(
      and(
        isNull(vblogPost.deletedAt),
        visibilityGate,
        ...(cursorCond ? [cursorCond] : []),
      ),
    )
    .orderBy(desc(vblogPost.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore && page.length > 0 ? page[page.length - 1].id : null;

  const posts = await hydratePosts(page, viewer, { withComments: true });
  return { posts, nextCursor };
}

/* ── V0：getPost（单条；public OR own-private） ─────────────── */

/**
 * 单条微博：viewer>0 时 public + own-private；viewer=0 只 public。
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
  const visible =
    row.visibility === "public" || (v > 0 && row.userId === v);
  if (!visible) return null;

  const posts = await hydratePosts([row], v);
  return posts[0] ?? null;
}

/* ── V0：getUserProfile（骨架，V3） ────────────────────────── */

export async function getUserProfile(
  username: string,
): Promise<UserProfile | null> {
  const rows = await db
    .select()
    .from(userInfo)
    .where(eq(userInfo.username, username))
    .limit(1);
  const u = rows[0];
  if (!u) return null;
  const extra = u.extra as Record<string, unknown> | null;
  return {
    id: u.id,
    username: u.username,
    avatar: extra?.avatar ? String(extra.avatar) : null,
    bio: extra?.bio ? String(extra.bio) : null,
    postCount: 0,
  };
}

/* ── V2：createPost（发布；@提及/#话题落库） ───────────────── */

/**
 * 发布：vblog_post 行 + vblog_post_image（images = put 后 URL，actions 已传）
 * + parseContent(content) → vblog_mention（username 解析，查不到跳过）
 * + vblog_topic（UNIQUE upsert）+ vblog_post_topic（topic post_count+1，D5）。
 */
export async function createPost(input: CreatePostInput): Promise<CreatePostResult> {
  const content = input.content.trim();
  if (content.length === 0 || content.length > POST_MAX_CHARS) {
    return { ok: false, message: `正文 ${content.length} / 上限 ${POST_MAX_CHARS}` };
  }
  const visibility: PostVisibility =
    input.visibility === "private" ? "private" : "public";

  const images = (input.images ?? []).filter(Boolean);

  const ins = await db
    .insert(vblogPost)
    .values({
      userId: input.userId,
      content,
      visibility,
      imageCount: images.length,
    })
    .$returningId();
  const postId = ins[0].id;

  // vblog_post_image（sortOrder = 数组序；thumbUrl = url，MVP）
  if (images.length > 0) {
    await db.insert(vblogPostImage).values(
      images.map((url, i) => ({
        postId,
        url,
        thumbUrl: url,
        sortOrder: i,
      })),
    );
  }

  const parsed = parseContent(content);

  // vblog_mention（username → user_info.id；查不到跳过）
  if (parsed.mentions.length > 0) {
    const users = await db
      .select({ id: userInfo.id, username: userInfo.username })
      .from(userInfo)
      .where(inArray(userInfo.username, parsed.mentions));
    const byName = new Map(users.map((u) => [u.username, u.id]));
    const rows = parsed.mentions
      .map((name) => ({ postId, userId: byName.get(name) ?? null }))
      .filter(
        (m): m is { postId: number; userId: number } => m.userId !== null,
      );
    if (rows.length > 0) await db.insert(vblogMention).values(rows);
  }

  // vblog_topic（UNIQUE upsert：name '#词' + slug）+ vblog_post_topic
  if (parsed.topics.length > 0) {
    const names = parsed.topics.map(topicName);
    const existing = await db
      .select({ id: vblogTopic.id, name: vblogTopic.name })
      .from(vblogTopic)
      .where(inArray(vblogTopic.name, names));
    const byName = new Map(existing.map((t) => [t.name, t.id]));

    const missing = names.filter((n) => !byName.has(n));
    if (missing.length > 0) {
      await db
        .insert(vblogTopic)
        .values(missing.map((n) => ({ name: n, slug: topicSlug(n) })));
      const fresh = await db
        .select({ id: vblogTopic.id, name: vblogTopic.name })
        .from(vblogTopic)
        .where(inArray(vblogTopic.name, missing));
      for (const t of fresh) byName.set(t.name, t.id);
    }
    const ptRows = names.map((n) => ({
      postId,
      topicId: byName.get(n)!,
    }));
    await db.insert(vblogPostTopic).values(ptRows);
    // D5：topic post_count+1
    await db
      .update(vblogTopic)
      .set({ postCount: sql`${vblogTopic.postCount} + ${names.length}` })
      .where(inArray(vblogTopic.name, names));
  }

  return { ok: true, id: postId };
}

/* ── V2：createComment（评论写路径） ───────────────────────── */

/**
 * 评论：≤1000（varchar(1000)，C8：无图片）；vblog_post.comment_count+1（D5/S8）。
 * 主博不存在/软删 → false。
 */
export async function createComment(
  input: CreateCommentInput,
): Promise<CreateCommentResult> {
  const content = input.content.trim();
  if (content.length === 0 || content.length > COMMENT_MAX_CHARS) {
    return {
      ok: false,
      message: `评论 ${content.length} / 上限 ${COMMENT_MAX_CHARS}`,
    };
  }

  const post = await db
    .select({ id: vblogPost.id, deletedAt: vblogPost.deletedAt })
    .from(vblogPost)
    .where(eq(vblogPost.id, input.postId))
    .limit(1);
  if (!post[0] || post[0].deletedAt) {
    return { ok: false, message: "主博不存在" };
  }

  const ins = await db
    .insert(vblogComment)
    .values({ postId: input.postId, userId: input.userId, content })
    .$returningId();

  // D5/S8：comment_count+1（GREATEST 防负）
  await db
    .update(vblogPost)
    .set({ commentCount: sql`GREATEST(${vblogPost.commentCount} + 1, 0)` })
    .where(eq(vblogPost.id, input.postId));

  return { ok: true, id: ins[0].id };
}

/* ── V2：toggleLike（点赞 toggle） ─────────────────────────── */

/**
 * 点赞 toggle：
 * - 未赞 → insert（uk_like）+ like_count+1
 * - 已赞 → delete + like_count-1（GREATEST 防负）
 * - 并发 ER_DUP_ENTRY → 视为已赞（另一请求已 +1，不重复计）。
 * - 主博不存在/软删 → ok:false。
 */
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

  const existing = await db
    .select({ id: vblogPostLike.id })
    .from(vblogPostLike)
    .where(
      and(eq(vblogPostLike.postId, postId), eq(vblogPostLike.userId, userId)),
    )
    .limit(1);

  if (existing[0]) {
    // 取消点赞
    await db
      .delete(vblogPostLike)
      .where(
        and(eq(vblogPostLike.postId, postId), eq(vblogPostLike.userId, userId)),
      );
    await db
      .update(vblogPost)
      .set({ likeCount: sql`GREATEST(${vblogPost.likeCount} - 1, 0)` })
      .where(eq(vblogPost.id, postId));
    return { ok: true, liked: false, likeCount: await readLikeCount(postId) };
  }

  try {
    await db.insert(vblogPostLike).values({ postId, userId });
    await db
      .update(vblogPost)
      .set({ likeCount: sql`GREATEST(${vblogPost.likeCount} + 1, 0)` })
      .where(eq(vblogPost.id, postId));
  } catch (e) {
    let code = "";
    let cur: unknown = e;
    for (let d = 0; cur && d < 5; d += 1) {
      const c = cur as { code?: string; cause?: unknown };
      if (typeof c.code === "string") code = c.code;
      cur = c.cause;
    }
    if (code !== "ER_DUP_ENTRY") throw e;
    // 并发已赞（uk_like 挡下）→ 计数不补
    return { ok: true, liked: true, likeCount: await readLikeCount(postId) };
  }

  return { ok: true, liked: true, likeCount: await readLikeCount(postId) };
}

/* ── V2：createRepost（转发；同表自引用行，D7） ─────────────── */

/**
 * 转发：vblog_post 插新行（repostOfId=原博；content=转评语，visibility=public）；
 * 原博 repost_count+1（D5/S8）。原博不存在/软删 → false。
 */
export async function createRepost(
  input: CreateRepostInput,
): Promise<CreateRepostResult> {
  const content = input.content.trim();
  if (content.length === 0 || content.length > POST_MAX_CHARS) {
    return {
      ok: false,
      message: `转评语 ${content.length} / 上限 ${POST_MAX_CHARS}`,
    };
  }

  const post = await db
    .select({ id: vblogPost.id, deletedAt: vblogPost.deletedAt })
    .from(vblogPost)
    .where(eq(vblogPost.id, input.postId))
    .limit(1);
  if (!post[0] || post[0].deletedAt) {
    return { ok: false, message: "原博不存在" };
  }

  const ins = await db
    .insert(vblogPost)
    .values({
      userId: input.userId,
      content,
      visibility: "public",
      repostOfId: input.postId,
    })
    .$returningId();

  // D5/S8：原博 repost_count+1（GREATEST 防负）
  await db
    .update(vblogPost)
    .set({ repostCount: sql`GREATEST(${vblogPost.repostCount} + 1, 0)` })
    .where(eq(vblogPost.id, input.postId));

  return { ok: true, id: ins[0].id };
}

/* ── V2：getComments / getReposts ─────────────────────────── */

/**
 * 某主博的评论（软删过滤 S3；游标 id ASC——正序阅读）。
 */
export async function getComments(opts: {
  postId: number;
  cursor?: number;
  limit?: number;
}): Promise<CommentsResult> {
  const limit = Math.min(Math.max(opts.limit ?? FEED_PAGE_SIZE, 1), 50);

  const cursorCond =
    opts.cursor !== undefined ? sql`${vblogComment.id} > ${opts.cursor}` : undefined;

  const rows = await db
    .select()
    .from(vblogComment)
    .where(
      and(
        eq(vblogComment.postId, opts.postId),
        isNull(vblogComment.deletedAt),
        ...(cursorCond ? [cursorCond] : []),
      ),
    )
    .orderBy(asc(vblogComment.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = page.length > 0 ? page[page.length - 1].id : null;

  const comments = await hydrateComments(page);
  return { comments, nextCursor };
}

/**
 * 某原博的转发行（repost_of_id = id；id DESC；软删过滤；游标 id DESC）。
 * viewer 互动状态；原博卡片（repostOfId = 本 id → hydrate 回原博自身，无害）。
 */
export async function getReposts(
  postId: number,
  viewer: number | null | undefined,
  opts?: { cursor?: number; limit?: number },
): Promise<RepostsResult> {
  const limit = Math.min(Math.max(opts?.limit ?? FEED_PAGE_SIZE, 1), 50);

  const cursorCond =
    opts?.cursor !== undefined ? sql`${vblogPost.id} < ${opts.cursor}` : undefined;

  const rows = await db
    .select()
    .from(vblogPost)
    .where(
      and(
        eq(vblogPost.repostOfId, postId),
        isNull(vblogPost.deletedAt),
        ...(cursorCond ? [cursorCond] : []),
      ),
    )
    .orderBy(desc(vblogPost.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore && page.length > 0 ? page[page.length - 1].id : null;

  const posts = await hydratePosts(page, viewer ?? 0);
  return { posts, nextCursor };
}

/* ── hydrate（getFeed / getPost / getReposts 共用） ─────────── */

/**
 * hydratePosts：PostRow[] → FeedPost[]（作者/计数/my-interaction/repost 原博）。
 * - viewer 互动状态批量（§7.3：likedByMe / repostedByMe / commentedByMe）
 * - repostOfId ≠ null → hydrate 原博（一层；原博自身 repostOfId=null 不再递归）。
 * - opts.withComments：hydrate 最新 FEED_COMMENT_PREVIEW 条评论（feed 卡片预览，V2.5；
 *   详情页/转发行不传 → 空，避免重复取）。
 */
async function hydratePosts(
  rows: PostRow[],
  viewer: number,
  opts?: { withComments?: boolean },
): Promise<FeedPost[]> {
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const authorIds = [...new Set(rows.map((r) => r.userId))];
  const repostIds = [
    ...new Set(
      rows.map((r) => r.repostOfId).filter((x): x is number => x !== null),
    ),
  ];

  /* ── 作者（批量；avatar = extra.avatar，MVP 可空） ── */
  const authors = await hydrateAuthors(authorIds);

  /* ── my-interaction（§7.3 批量） ── */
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
    for (const r of repostRows) if (r.repostOfId !== null) myRepost.add(r.repostOfId);
    for (const r of commentRows) myComment.add(r.postId);
  }

  /* ── repost 原博（一层；软删原博 → null） ── */
  const repostMap = new Map<number, FeedPost>();
  if (repostIds.length > 0) {
    const origRows = await db
      .select()
      .from(vblogPost)
      .where(and(inArray(vblogPost.id, repostIds), isNull(vblogPost.deletedAt)));
    const origPosts = await hydratePosts(origRows, viewer);
    for (const p of origPosts) repostMap.set(p.id, p);
  }

  /* ── images / topics / mentions（批量；ptRows 先行供 topicRows 用） ── */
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

  /* ── 最新 N 条评论预览（feed 卡片；V2.5） ── */
  let commentMap = new Map<number, FeedComment[]>();
  if (opts?.withComments) {
    commentMap = await latestCommentsByPost(ids);
  }

  const topicIds = [...new Set(ptRows.map((x) => x.topicId))];
  const topicRows =
    topicIds.length > 0
      ? await db.select().from(vblogTopic).where(inArray(vblogTopic.id, topicIds))
      : [];
  const topicMap = new Map(topicRows.map((t) => [t.id, t]));

  const mentionUserIds = [...new Set(mentionRows.map((m) => m.userId))];
  const mentionUsers = new Map<number, string>();
  if (mentionUserIds.length > 0) {
    const ur = await db
      .select({ id: userInfo.id, username: userInfo.username })
      .from(userInfo)
      .where(inArray(userInfo.id, mentionUserIds));
    for (const u of ur) mentionUsers.set(u.id, u.username);
  }

  return rows.map((r) => {
    const a = authors.get(r.userId);
    const repost =
      r.repostOfId !== null ? repostMap.get(r.repostOfId) ?? null : null;
    return {
      id: r.id,
      content: r.content,
      visibility: r.visibility as PostVisibility,
      createdAt: r.createdAt,
      createdAtLabel: fmtCst(r.createdAt),
      userId: r.userId,
      username: a?.username ?? "?",
      avatar: a?.avatar ?? null,
      repostOfId: r.repostOfId,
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
          return t ? { id: t.id, name: t.name, slug: t.slug } : { id: pt.topicId, name: "?", slug: "?" };
        }),
      mentions: mentionRows
        .filter((m) => m.postId === r.id)
        .map((m) => ({ id: m.userId, username: mentionUsers.get(m.userId) ?? "?" })),
      repost,
      latestComments: commentMap.get(r.id) ?? [],
    };
  });
}

/** hydrateComments：评论行 → FeedComment[]（作者批量） */
async function hydrateComments(
  rows: Array<{
    id: number;
    postId: number;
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
      content: r.content,
      createdAt: r.createdAt,
      createdAtLabel: fmtCst(r.createdAt),
      userId: r.userId,
      username: a?.username ?? "?",
      avatar: a?.avatar ?? null,
    };
  });
}

/**
 * 每帖最新 N 条评论（V2.5 feed 预览）。
 * - ORDER BY post_id, id DESC（每帖内新在前）；limit = ids.length × N（全局截断）；
 * - JS 按 postId 分桶取前 N（每帖至多 N；全局截断时部分帖可能少拿——feed 预览可接受，
 *   热帖吃满配额时另一帖为空；MVP 规模（页 ≤50 帖）影响可忽略）；
 * - 软删过滤（S3）；hydrate 作者（与 getComments 同）。
 */
async function latestCommentsByPost(
  ids: number[],
): Promise<Map<number, FeedComment[]>> {
  const map = new Map<number, FeedComment[]>();
  if (ids.length === 0) return map;
  const rows = await db
    .select({
      id: vblogComment.id,
      postId: vblogComment.postId,
      userId: vblogComment.userId,
      content: vblogComment.content,
      createdAt: vblogComment.createdAt,
    })
    .from(vblogComment)
    .where(
      and(
        inArray(vblogComment.postId, ids),
        isNull(vblogComment.deletedAt),
      ),
    )
    .orderBy(sql`${vblogComment.postId} ASC, ${vblogComment.id} DESC`)
    .limit(ids.length * FEED_COMMENT_PREVIEW);
  const comments = await hydrateComments(rows);
  for (const c of comments) {
    const bucket = map.get(c.postId);
    if (bucket) {
      if (bucket.length < FEED_COMMENT_PREVIEW) bucket.push(c);
    } else map.set(c.postId, [c]);
  }
  return map;
}

/** 作者批量（id → { username, avatar }；avatar = extra.avatar，可空） */
async function hydrateAuthors(ids: number[]): Promise<Map<number, AuthorRow>> {
  const map = new Map<number, AuthorRow>();
  if (ids.length === 0) return map;
  const rows = await db
    .select({
      id: userInfo.id,
      username: userInfo.username,
      extra: userInfo.extra,
    })
    .from(userInfo)
    .where(inArray(userInfo.id, ids));
  for (const u of rows) {
    const extra = u.extra as Record<string, unknown> | null;
    map.set(u.id, {
      id: u.id,
      username: u.username,
      avatar: extra?.avatar ? String(extra.avatar) : null,
    });
  }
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