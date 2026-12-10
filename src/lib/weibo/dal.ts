/**
 * 微博系统 DAL — 九表操作（vblog_system.md §五 V0/V1）。
 *
 *   getFeed       — 全站 public 流（S2 可见性 + S3 软删；Q2 游标；private 仅作者）
 *   getPost       — 单条详情（正文 + 互动计数 + 原博摘要）
 *   createPost    — 发布（V1：正文 + 图片 + @提及/#话题解析落库）
 *   getUserProfile— 个人主页（user + 计数；follow/follower 走 vblog_user_follow_stat）
 *
 * V0 = 查询骨架；V1 = createPost 写路径 + hydrate 补全（图/话题/提及/用户名）。
 *
 * 时间约定：datetime 字面量 = UTC+8 墙钟（见 ../db/time.ts）。
 */

"use server";

import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "../db";
import { fmtCst, nowCst } from "../db/time";
import {
  userInfo,
  vblogComment,
  vblogMention,
  vblogPost,
  vblogPostImage,
  vblogPostLike,
  vblogPostTopic,
  vblogTopic,
  type DbVblogPost,
  type PostVisibility,
} from "../db/schema";
import { FEED_PAGE_SIZE, POST_MAX_CHARS, POST_MAX_IMAGES } from "./constants";
import { parseContent, topicName, topicSlug } from "./parse";

/* ── 类型（§5.3 FeedPost，查询结果扁平化） ─────────────────── */

export interface FeedPostImage {
  url: string;
  thumbUrl: string | null;
}

export interface FeedPostRepostOf {
  id: number;
  username: string;
  content: string;
}

export interface FeedPostTopicRef {
  name: string;
  slug: string;
}

export interface FeedPostMentionRef {
  username: string;
}

export interface FeedPostCounts {
  repost: number;
  comment: number;
  like: number;
}

export interface FeedPost {
  id: number;
  userId: number;
  username: string;
  avatar?: string | null;
  content: string;
  visibility: PostVisibility;
  images: FeedPostImage[];
  repostOf?: FeedPostRepostOf | null;
  topics: FeedPostTopicRef[];
  mentions: FeedPostMentionRef[];
  counts: FeedPostCounts;
  likedByMe: boolean;
  repostedByMe: boolean;
  commentedByMe: boolean;
  createdAt: string; // fmtCst 格式化后（"2026-12-10 14:30"）
  isDeleted: boolean;
}

export interface FeedResult {
  posts: FeedPost[];
  nextCursor: number | null;
}

export interface ProfileUser {
  id: number;
  username: string;
  avatar?: string | null;
  bio?: string | null;
  role: string;
}

export interface UserProfile {
  user: ProfileUser;
  isFollowing: boolean;
  stats: { postCount: number; followCount: number; followerCount: number };
}

/* ── Feed（§7.1：全站 public 流；S2 可见性 + S3 软删；Q2 游标） ── */

/**
 * getFeed：全站 public 流（id DESC，新→旧）。
 * 可见性 = 唯一门槛：visibility='public'（S2）+ deleted_at IS NULL（S3）；
 * public 帖对所有人可见（登录与否、是否关注）；private = 仅作者。
 * viewerId 可选：登录 → 自己的 private 帖也进流；未登录（0）→ 只看 public。
 * 游标（Q2）：cursor = lastSeenPostId，p.id < cursor 取更早。
 */
export async function getFeed(opts: {
  userId?: number;
  cursor?: number;
  limit?: number;
}): Promise<FeedResult> {
  const limit = opts.limit ?? FEED_PAGE_SIZE;
  const viewerId = opts.userId ?? 0;

  // 可见性门槛：public 全员可见；private 仅作者（viewerId = 作者时并入）
  const conds = [isNull(vblogPost.deletedAt)];
  if (viewerId > 0) {
    conds.push(
      sql`(${vblogPost.visibility} = 'public' OR (${vblogPost.userId} = ${viewerId} AND ${vblogPost.visibility} = 'private'))`,
    );
  } else {
    conds.push(eq(vblogPost.visibility, "public"));
  }
  if (opts.cursor !== undefined && opts.cursor !== null) {
    conds.push(sql`${vblogPost.id} < ${opts.cursor}`);
  }

  const rows = await db
    .select()
    .from(vblogPost)
    .where(and(...conds))
    .orderBy(desc(vblogPost.id))
    .limit(limit);

  const posts = await hydratePosts(rows, viewerId);
  const nextCursor = rows.length === limit ? rows[rows.length - 1].id : null;

  return { posts, nextCursor };
}

/**
 * 单条详情（正文 + 计数 + 原博摘要 + 我的互动状态）。
 * 可见性（S2）：public 全员可见；private 仅作者（viewerId === userId）。
 */
export async function getPost(
  id: number,
  viewerId?: number,
): Promise<FeedPost | null> {
  const conds = [isNull(vblogPost.deletedAt)];
  if (viewerId) {
    conds.push(
      sql`(${vblogPost.visibility} = 'public' OR (${vblogPost.userId} = ${viewerId} AND ${vblogPost.visibility} = 'private'))`,
    );
  } else {
    conds.push(eq(vblogPost.visibility, "public"));
  }
  const rows = await db
    .select()
    .from(vblogPost)
    .where(and(eq(vblogPost.id, id), and(...conds)))
    .limit(1);

  if (!rows[0]) return null;
  const posts = await hydratePosts(rows, viewerId ?? 0);
  return posts[0] ?? null;
}

/* ── 个人主页 ─────────────────────────────────────────────── */

/**
 * 个人主页（V3 用；V0 骨架：user + 计数）。
 * user_info 无 post_count 列 —— 微博数走 vblog_post COUNT（Q2/D16）。
 */
export async function getUserProfile(
  username: string,
  viewerId?: number,
): Promise<UserProfile | null> {
  void username;
  void viewerId;

  // TODO(V3): user_info + vblog_user_follow_stat + vblog_post COUNT
  return null;
}

/* ── 发布（V1：createPost + @提及/#话题解析落库） ──────────── */

/**
 * 发布微博（§5.2 createPost）。
 *
 * 流程：正文校验（≤200）→ insert vblog_post → 图片（vblog_post_image，sort_order 0–3）
 * → parseContent 解析 @提及/#话题 → mentions 落 vblog_mention（按 username 查 user_info.id）
 * → topics 落 vblog_topic（UNIQUE upsert：name/slug/post_count+1）+ vblog_post_topic。
 *
 * images = URL 列表（先 upload.put 后传 URL；upload.ts 抽象层）。
 */
export async function createPost(p: {
  userId: number;
  content: string;
  visibility: PostVisibility;
  images?: string[];
}): Promise<{ ok: true; id: number } | { ok: false; message: string }> {
  const content = p.content.trim();
  if (!content) return { ok: false, message: "正文不能为空" };
  if (content.length > POST_MAX_CHARS) {
    return { ok: false, message: `正文最多 ${POST_MAX_CHARS} 字` };
  }
  const images = p.images ?? [];
  if (images.length > POST_MAX_IMAGES) {
    return { ok: false, message: `图片最多 ${POST_MAX_IMAGES} 张` };
  }

  // 1. 主行
  const inserted = await db
    .insert(vblogPost)
    .values({
      userId: p.userId,
      content,
      visibility: p.visibility,
      imageCount: images.length,
      createdAt: nowCst(),
      updatedAt: nowCst(),
    })
    .$returningId();
  const postId = inserted[0]?.id;
  if (!postId) return { ok: false, message: "插入失败" };

  // 2. 配图（sort_order = 下标；thumb_url = url，MVP）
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

  // 3. @提及 / #话题解析落库
  const parsed = parseContent(content);

  // mentions：按 username 查 user_info.id（查不到的跳过，不阻断发布）
  if (parsed.mentions.length > 0) {
    const userRows = await db
      .select({ id: userInfo.id, username: userInfo.username })
      .from(userInfo)
      .where(inArray(userInfo.username, parsed.mentions));
    const idByName = new Map(userRows.map((u) => [u.username, u.id]));
    const mentionRows = parsed.mentions
      .map((name) => ({ postId, userId: idByName.get(name) ?? null }))
      .filter((m): m is { postId: number; userId: number } => m.userId !== null);
    if (mentionRows.length > 0) {
      await db.insert(vblogMention).values(mentionRows);
    }
  }

  // topics：vblog_topic UNIQUE(name) upsert（post_count +1）+ vblog_post_topic 关联
  for (const word of parsed.topics) {
    const name = topicName(word);
    const slug = topicSlug(word);
    const existing = await db
      .select({ id: vblogTopic.id })
      .from(vblogTopic)
      .where(eq(vblogTopic.name, name))
      .limit(1);
    let topicId: number;
    if (existing[0]) {
      topicId = existing[0].id;
      await db
        .update(vblogTopic)
        .set({ postCount: sql`${vblogTopic.postCount} + 1` })
        .where(eq(vblogTopic.id, topicId));
    } else {
      const ins = await db
        .insert(vblogTopic)
        .values({ name, slug, postCount: 1 })
        .$returningId();
      topicId = ins[0]?.id ?? 0;
    }
    if (topicId) {
      await db
        .insert(vblogPostTopic)
        .values({ postId, topicId })
        .onDuplicateKeyUpdate({ set: { postId: sql`VALUES(${vblogPostTopic.postId})` } });
    }
  }

  return { ok: true, id: postId };
}

/* ── hydrate（V1：计数 + 我的互动状态 + 图/话题/提及/用户名） ── */

async function hydratePosts(
  rows: DbVblogPost[],
  viewerId?: number,
): Promise<FeedPost[]> {
  if (rows.length === 0) return [];

  const postIds = rows.map((r) => r.id);
  const userIds = [...new Set(rows.map((r) => r.userId))];

  // 作者信息（username/avatar；extra.avatar 由 auth DAL ensureDefaultUser 写入）
  const userRows = await db
    .select({
      id: userInfo.id,
      username: userInfo.username,
      extra: userInfo.extra,
    })
    .from(userInfo)
    .where(inArray(userInfo.id, userIds));
  const userMap = new Map(
    userRows.map((u) => [
      u.id,
      {
        username: u.username,
        avatar:
          (u.extra as { avatar?: string | null } | null)?.avatar ?? null,
      },
    ]),
  );

  // 配图（sort_order 升序）
  const imageRows = await db
    .select({
      postId: vblogPostImage.postId,
      url: vblogPostImage.url,
      thumbUrl: vblogPostImage.thumbUrl,
    })
    .from(vblogPostImage)
    .where(inArray(vblogPostImage.postId, postIds))
    .orderBy(vblogPostImage.sortOrder);
  const imageMap = new Map<number, FeedPostImage[]>();
  for (const img of imageRows) {
    const arr = imageMap.get(img.postId) ?? [];
    arr.push({ url: img.url, thumbUrl: img.thumbUrl ?? null });
    imageMap.set(img.postId, arr);
  }

  // 话题（vblog_post_topic × vblog_topic）
  const topicRows = await db
    .select({
      postId: vblogPostTopic.postId,
      name: vblogTopic.name,
      slug: vblogTopic.slug,
    })
    .from(vblogPostTopic)
    .innerJoin(vblogTopic, eq(vblogPostTopic.topicId, vblogTopic.id))
    .where(inArray(vblogPostTopic.postId, postIds));
  const topicMap = new Map<number, FeedPostTopicRef[]>();
  for (const t of topicRows) {
    const arr = topicMap.get(t.postId) ?? [];
    arr.push({ name: t.name, slug: t.slug });
    topicMap.set(t.postId, arr);
  }

  // 提及（vblog_mention × user_info.username；查不到的跳过）
  const mentionRows = await db
    .select({
      postId: vblogMention.postId,
      username: userInfo.username,
    })
    .from(vblogMention)
    .innerJoin(userInfo, eq(vblogMention.userId, userInfo.id))
    .where(
      and(
        inArray(vblogMention.postId, postIds),
        // MVP 只有主博提及（V2 评论提及时 postId 非空；防御性过滤）
        isNotNull(vblogMention.postId),
      ),
    );
  const mentionMap = new Map<number, FeedPostMentionRef[]>();
  for (const m of mentionRows) {
    if (m.postId === null) continue; // 评论提及（V2）；MVP 只有主博提及
    const arr = mentionMap.get(m.postId) ?? [];
    arr.push({ username: m.username });
    mentionMap.set(m.postId, arr);
  }

  // 我的互动状态（逐条；V2 优化批量 §7.3）
  const likedRows = viewerId
    ? await db
        .select({ postId: vblogPostLike.postId })
        .from(vblogPostLike)
        .where(
          and(
            eq(vblogPostLike.userId, viewerId),
            inArray(vblogPostLike.postId, postIds),
          ),
        )
    : [];
  const likedSet = new Set(likedRows.map((r) => r.postId));

  const commentedRows = viewerId
    ? await db
        .select({ postId: vblogComment.postId })
        .from(vblogComment)
        .where(
          and(
            eq(vblogComment.userId, viewerId),
            inArray(vblogComment.postId, postIds),
          ),
        )
    : [];
  const commentedSet = new Set(commentedRows.map((r) => r.postId));

  const repostRows = viewerId
    ? await db
        .select({ repostOfId: vblogPost.repostOfId })
        .from(vblogPost)
        .where(
          and(
            eq(vblogPost.userId, viewerId),
            inArray(vblogPost.repostOfId, postIds),
          ),
        )
    : [];
  const repostedSet = new Set(repostRows.map((r) => r.repostOfId ?? -1));

  return rows.map((r) => {
    const author = userMap.get(r.userId);
    return {
      id: r.id,
      userId: r.userId,
      username: author?.username ?? "",
      avatar: author?.avatar ?? null,
      content: r.content,
      visibility: r.visibility as PostVisibility,
      images: imageMap.get(r.id) ?? [],
      repostOf: null, // TODO(V2)：原博摘要（转发）
      topics: topicMap.get(r.id) ?? [],
      mentions: mentionMap.get(r.id) ?? [],
      counts: {
        repost: r.repostCount,
        comment: r.commentCount,
        like: r.likeCount,
      },
      likedByMe: likedSet.has(r.id),
      repostedByMe: repostedSet.has(r.id),
      commentedByMe: commentedSet.has(r.id),
      createdAt: fmtCst(r.createdAt),
      isDeleted: r.deletedAt !== null,
    };
  });
}

