/**
 * 微博系统 DAL — 九表操作骨架（vblog_system.md §五 V0）。
 *
 *   getFeed       — 首页 feed（关注 UNION 自身；S2 可见性过滤；S3 软删过滤）
 *   getPost       — 单条详情（正文 + 互动计数 + 原博摘要）
 *   getUserProfile— 个人主页（user + 计数；follow/follower 走 vblog_user_follow_stat）
 *
 * V0 范围 = 查询骨架可跑（smoke S7 验证：feed 查询 + 游标分页 + 互动状态回读）。
 * 写路径（createPost/toggleLike/…）V1/V2 接入；本文件先立类型与读路径。
 *
 * 时间约定：datetime 字面量 = UTC+8 墙钟（见 ../db/time.ts）。
 */

"use server";

import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "../db";
import { fmtCst } from "../db/time";
import {
  vblogComment,
  vblogPost,
  vblogPostLike,
  vblogUserFollow,
  type DbVblogPost,
  type PostVisibility,
} from "../db/schema";

/* ── 常量（V0：与 constants.ts 对齐，文件后建） ─────────────── */

/** feed 页大小（§5.1 constants.ts 单源；V0 先内联） */
const FEED_PAGE_SIZE = 20;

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

/* ── Feed（§7.1：关注列表 UNION 自身；S2/S3 过滤；Q2 游标） ── */

/**
 * 首页 feed：当前用户关注的人 + 自己发的微博。
 * 过滤：visibility='public'（S2；MVP 全 public，照写）、deleted_at IS NULL（S3）。
 * 游标（Q2）：cursor = lastSeenPostId，p.id < cursor 取更早。
 */
export async function getFeed(opts: {
  userId: number;
  cursor?: number;
  limit?: number;
}): Promise<FeedResult> {
  const limit = opts.limit ?? FEED_PAGE_SIZE;

  // 关注列表（自 join：followee_id）
  const followRows = await db
    .select({ followeeId: vblogUserFollow.followeeId })
    .from(vblogUserFollow)
    .where(eq(vblogUserFollow.followerId, opts.userId));
  const followIds = followRows.map((r) => r.followeeId);

  // 查询主体：user_id IN (关注 ∪ 自身)
  const userIds =
    followIds.length > 0
      ? [...new Set([opts.userId, ...followIds])]
      : [opts.userId];

  const conds = [
    inArray(vblogPost.userId, userIds),
    eq(vblogPost.visibility, "public"),
    isNull(vblogPost.deletedAt),
  ];
  if (opts.cursor !== undefined && opts.cursor !== null) {
    conds.push(sql`${vblogPost.id} < ${opts.cursor}`);
  }

  const rows = await db
    .select()
    .from(vblogPost)
    .where(and(...conds))
    .orderBy(desc(vblogPost.id))
    .limit(limit);

  const posts = await hydratePosts(rows, opts.userId);
  const nextCursor = rows.length === limit ? rows[rows.length - 1].id : null;

  return { posts, nextCursor };
}

/**
 * 单条详情（正文 + 计数 + 原博摘要 + 我的互动状态）。
 */
export async function getPost(
  id: number,
  viewerId?: number,
): Promise<FeedPost | null> {
  const rows = await db
    .select()
    .from(vblogPost)
    .where(
      and(
        eq(vblogPost.id, id),
        eq(vblogPost.visibility, "public"),
        isNull(vblogPost.deletedAt),
      ),
    )
    .limit(1);

  if (!rows[0]) return null;
  const posts = await hydratePosts(rows, viewerId);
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

/* ── hydrate（V0：计数 + 我的互动状态；图/话题/提及 V1+） ──── */

async function hydratePosts(
  rows: DbVblogPost[],
  viewerId?: number,
): Promise<FeedPost[]> {
  if (rows.length === 0) return [];

  const postIds = rows.map((r) => r.id);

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

  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    username: "", // TODO(V1+)：user_info.username
    avatar: null,
    content: r.content,
    visibility: r.visibility as PostVisibility,
    images: [], // TODO(V1+)：vblog_post_image
    repostOf: null, // TODO(V1+)：原博摘要
    topics: [], // TODO(V1+)：vblog_post_topic × vblog_topic
    mentions: [], // TODO(V1+)：vblog_mention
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
  }));
}

