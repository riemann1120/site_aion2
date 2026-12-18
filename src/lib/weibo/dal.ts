/**
 * 微博 DAL（vblog_system.md §四/§七）。
 *
 * 'use server' — Server Actions（actions/weibo.ts）直接调用；页面直接消费。
 * "use server" 文件只能导出 async 函数（TS71011）→ 类型全在 types.ts。
 *
 * ── V1 读路径 ──
 * getFeed         — 全站 public 流（可见性 = 唯一门槛：public OR own-private，S2/D10）+ 游标 id DESC（Q2）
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
 * ── V3（关注 + 个人主页；vblog_system.md §5.2） ──
 * toggleFollow    — 关注/取关（vblog_user_follow UNIQUE + vblog_user_follow_stat 计数；
 *                   ER_DUP_ENTRY 幂等，同 toggleLike）
 * getUserProfile  — V3 完整版（isFollowing + stats{postCount,followCount,followerCount}）
 * getUserPosts    — 某用户微博（public OR own-private；游标 id DESC；个人主页列表）
 * getFollowList   — 我关注的人（followerId=me，idx_follow_follower；id DESC）
 * getFollowerList — 关注我的人（followeeId=me，idx_follow_followee；id DESC）
 *
 * ── V4（搜索 + 软删；vblog_system.md §八） ──
 * searchPosts     — /search?q=（MVP LIKE：content LIKE %q%，S2 可见性门，游标 id DESC）
 * searchUsers     — /search?tab=user（username LIKE %q%，id DESC 游标）
 * deletePost      — 软删（F11/D13：deleted_at=now；计数列保留防级联；
 *                   author-only；原博侧 repost_count-1 GREATEST 防负）
 *
 * ── 约定（同用户系统） ──
 *   - id = int unsigned；时间列 datetime(3) = UTC+8 墙钟（lib/db/time.ts；展示 fmtCst）
 *   - S3 软删过滤 deleted_at IS NULL；S2 可见性；S8 计数写时 ±1（GREATEST 防负）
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
  DeletePostResult,
  FeedComment,
  FeedPost,
  FeedResult,
  FollowListResult,
  PostRow,
  ProfileResult,
  RepostsResult,
  SearchUsersResult,
  ToggleFollowResult,
  ToggleLikeResult,
  UserProfile,
} from "./types";

/**
 * 事务句柄（db.transaction 回调的 tx；与 db 同接口，仅 execute/select 等）。
 * 写路径全部走 db.transaction（vblog_system.md D17「计数 = ACID 事务」）。
 */
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/* ── V0/V1：getFeed（全站 public 流；S2/D10 可见性门） ─────── */

/**
 * Feed（S2/D10：可见性 = 唯一门槛，private = 仅自己）。
 * - viewer = 0（匿名）→ 全站 public；
 * - viewer > 0 → public + own-private（作者本人）；关注关系不拓宽可见性；
 * - 软删过滤（S3）；游标 = id < cursor（id DESC，Q2；cursor = 上页末条 id，不含本条）；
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

  /* 可见性口径统一（vblog_system.md D10 / S2）：private = 仅自己。
   *   帖可见 = public（全站流） OR own-private（作者本人）；viewer=0（匿名）→ 只 public。
   *   关注关系不拓宽可见性（「仅粉丝可见」是 V3 预留语义，未启用）。
   * 与 getPost / getUserPosts / getTopicPosts / searchPosts 的 S2 门完全一致。 */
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

/* ── V3：getUserProfile（完整版：isFollowing + stats） ─────── */

/**
 * V3 完整版个人主页（/u/<vblogId>；D24）：
 * - user（user_info：id/username/avatar/bio）+ postCount（public + 未删，冗余 COUNT）；
 * - stats：vblog_user_follow_stat（follow_count/follower_count；行缺失 = 0）；
 * - isFollowing：viewer（viewerId ?? 0）→ target；自看 = false。
 * 路由标识 = vblog_id（不透明串）；无此用户 → null。
 */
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
    avatar: rawAvatar && isAvatarUrl(rawAvatar)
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

/* ── V3：getUserPosts（个人主页微博列表） ─────────────────── */

/**
 * 某用户的微博（个人主页列表）：public OR own-private（S2：自己看得到 private）；
 * 软删过滤（S3）；游标 id < cursor（id DESC，Q2）；hydrate 同 getFeed。
 * viewer = viewerId ?? 0（未登录只看 public）。
 */
export async function getUserPosts(
  targetUserId: number,
  viewerId?: number,
  opts?: { cursor?: number; limit?: number },
): Promise<FeedResult> {
  const viewer = viewerId ?? 0;
  const limit = Math.min(Math.max(opts?.limit ?? FEED_PAGE_SIZE, 1), 50);

  const visibilityGate =
    viewer > 0
      ? or(
          eq(vblogPost.visibility, "public"),
          and(
            eq(vblogPost.visibility, "private"),
            eq(vblogPost.userId, targetUserId),
          ),
        )
      : eq(vblogPost.visibility, "public");

  const cursorCond =
    opts?.cursor !== undefined ? lt(vblogPost.id, opts.cursor) : undefined;

  const rows = await db
    .select()
    .from(vblogPost)
    .where(
      and(
        eq(vblogPost.userId, targetUserId),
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

  const posts = await hydratePosts(page, viewer);
  return { posts, nextCursor };
}

/* ── V3：话题页（/topic/<slug>） ───────────────────────────── */

/**
 * 话题头（/topic/<slug>）：slug = encodeURIComponent(name)（uk_topic_slug）；
 * 无此话题 → null（话题未建 = 无帖）。
 */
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

/**
 * 话题帖列表（/topic/<slug>）：vblog_post_topic（topicId）→ vblog_post，
 * public OR own-private（S2：自己看得到 private）；软删过滤（S3）；
 * 游标 id < cursor（id DESC，Q2）；hydrate 同 getFeed（withComments）。
 * viewer = viewerId ?? 0（未登录只看 public）。
 */
export async function getTopicPosts(
  topicId: number,
  viewerId?: number,
  opts?: { cursor?: number; limit?: number },
): Promise<FeedResult> {
  const viewer = viewerId ?? 0;
  const limit = Math.min(Math.max(opts?.limit ?? FEED_PAGE_SIZE, 1), 50);

  const visibilityGate =
    viewer > 0
      ? or(
          eq(vblogPost.visibility, "public"),
          and(
            eq(vblogPost.visibility, "private"),
            eq(vblogPost.userId, viewer),
          ),
        )
      : eq(vblogPost.visibility, "public");

  const cursorCond =
    opts?.cursor !== undefined ? lt(vblogPost.id, opts.cursor) : undefined;

  /* topicId → postId（vblog_post_topic；UNIQUE uk_post_topic） */
  const ptRows = await db
    .select({ postId: vblogPostTopic.postId })
    .from(vblogPostTopic)
    .where(eq(vblogPostTopic.topicId, topicId));
  const postIds = ptRows.map((r) => r.postId);

  if (postIds.length === 0) return { posts: [], nextCursor: null };

  const rows = await db
    .select()
    .from(vblogPost)
    .where(
      and(
        inArray(vblogPost.id, postIds),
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

/* ── V3：toggleFollow（关注/取关；stat 计数） ──────────────── */

/**
 * 关注/取关 toggle（vblog_user_follow UNIQUE follower+followee）：
 * - 未关 → INSERT（ER_DUP_ENTRY 幂等，视为已关注）+ stat follow_count+1（follower）
 *   / follower_count+1（followee）；
 * - 已关 → DELETE + stat follow_count-1（follower）/ follower_count-1（followee）
 *   （GREATEST 防负，同 toggleLike）；
 * - stat 行缺失 → INSERT ... ON DUPLICATE KEY UPDATE（首关即建，Q2）。
 * - 自关（me === target）→ ok:false 'self'（UI 层判）。
 * - 主用户不存在（FK 拒）→ ok:false。
 */
export async function toggleFollow(
  followerId: number,
  followeeId: number,
): Promise<ToggleFollowResult> {
  if (followerId === followeeId) {
    return { ok: false, following: false, error: "self" };
  }

  // 事务化：关系行 + 两侧 stat 计数同生同灭（D17 ACID）。
  // ER_DUP_ENTRY 在事务内捕获 → 事务正常提交（不补计数，同 toggleLike 幂等语义）。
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
      // 取关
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
      // 并发已关（uk_follow 挡下）→ 计数不补（同 toggleLike）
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

/**
 * stat 行 bump（Q2：vblog_user_follow_stat；行缺失 = INSERT ... ON DUPLICATE
 * KEY UPDATE，首关即建）。delta = ±1；GREATEST 防负（unsigned 列，防下溢）。
 */
async function bumpFollowStat(
  tx: Tx,
  userId: number,
  col: "followCount" | "followerCount",
  delta: 1 | -1,
): Promise<void> {
  const colSql =
    col === "followCount"
      ? vblogUserFollowStat.followCount
      : vblogUserFollowStat.followerCount;
  const colName = col === "followCount" ? "follow_count" : "follower_count";
  // GREATEST(col ± 1, 0)：delta = ±1；GREATEST 防负（unsigned 列，防下溢）。
  // sign 走 sql.raw（drizzle execute 的 ${} 一律成 bind 参数，operator 位置须 raw）。
  const sign = delta > 0 ? "+" : "-";
  await tx.execute(sql`
    INSERT INTO ${vblogUserFollowStat} (user_id, ${sql.raw(colName)})
    VALUES (${userId}, 1)
    ON DUPLICATE KEY UPDATE
      ${sql.raw(colName)} =
        GREATEST(${sql.raw(colName)} ${sql.raw(sign)} 1, 0)
  `);
  // colSql 引用防 unused（drizzle 列对象；execute 用 raw，列名从 schema 派生）
  void colSql;
}

/* ── V3：getFollowList / getFollowerList（登录守卫；游标 id DESC） ── */

/**
 * 我关注的人（/u/<username>/follow；D24 登录守卫 = action 层复验，本函数纯查询）：
 * followerId = me，join user_info（followee），idx_follow_follower；
 * 游标 id < cursor（id DESC，Q2）；hydrate avatar/bio（extra）。
 */
export async function getFollowList(
  meId: number,
  opts?: { cursor?: number; limit?: number },
): Promise<FollowListResult> {
  const limit = Math.min(Math.max(opts?.limit ?? FEED_PAGE_SIZE, 1), 50);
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

/**
 * 关注我的人（/u/<username>/follower；D24 登录守卫同上）：
 * followeeId = me，join user_info（follower），idx_follow_followee；
 * 游标 id < cursor（id DESC，Q2）。
 */
export async function getFollowerList(
  meId: number,
  opts?: { cursor?: number; limit?: number },
): Promise<FollowListResult> {
  const limit = Math.min(Math.max(opts?.limit ?? FEED_PAGE_SIZE, 1), 50);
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

/** follow 行 → FollowUserItem（avatar/bio = extra；游标分页用） */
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
    // 读侧归一：旧 dataURL 懒转成静态 URL
    avatar: rawAvatar && isAvatarUrl(rawAvatar)
      ? rawAvatar
      : await resolveAvatar(r.userId, rawAvatar),
    bio: extra?.bio ? String(extra.bio) : null,
    createdAt: r.createdAt,
    createdAtLabel: fmtCst(r.createdAt),
  };
}

/* ── V4：searchPosts / searchUsers（§6.6；搜索页 LIKE） ────── */

/**
 * 搜索微博正文（/search?q=；MVP LIKE，§6.6）：
 * content LIKE '%q%'（转义 %/_/\），AND (visibility='public' OR user_id = me)（S2），
 * 软删过滤（S3）；游标 id < cursor（id DESC，Q2/D22 修订——严格小于，cursor = 上页末条 id）；
 * hydrate 同 getFeed（withComments：搜索卡片带评论预览，与 feed 一致）。
 * q trim 后空 → 空结果（调用方校验亦可）。viewer = viewerId ?? 0（匿名只 public）。
 */
export async function searchPosts(
  q: string,
  viewerId?: number,
  opts?: { cursor?: number; limit?: number },
): Promise<FeedResult> {
  const viewer = viewerId ?? 0;
  const limit = Math.min(Math.max(opts?.limit ?? FEED_PAGE_SIZE, 1), 50);
  const query = q.trim();
  if (!query) return { posts: [], nextCursor: null };

  /* LIKE 通配转义（%/_/\）：escape 后 LIKE ... ESCAPE '\'（单字符；见 searchPosts 注）。
     ⚠️ mysql2 execute 参数经 prepared statement，bind 值不被二次转义，转义安全。 */
  const like = `%${query.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

  /* S2 可见性门：public OR own-private（搜索不放宽 follow——MVP LIKE 规格即 S2） */
  const visibilityGate =
    viewer > 0
      ? or(
          eq(vblogPost.visibility, "public"),
          and(
            eq(vblogPost.visibility, "private"),
            eq(vblogPost.userId, viewer),
          ),
        )
      : eq(vblogPost.visibility, "public");

  const cursorCond =
    opts?.cursor !== undefined ? lt(vblogPost.id, opts.cursor) : undefined;

  const rows = await db
    .select()
    .from(vblogPost)
    .where(
      and(
        /* LIKE 通配转义（%/_/\）：ESCAPE 字符 = `\`（单字符）。
           ⚠️ ESCAPE 子句用 sql.raw 拼字面量：drizzle sql 模板内 `'\\'` 会被按源码
           文本发出 → MySQL 收到 ESCAPE '\\'（串内 `\\` = `\`，闭合）＝对；但模板
           片段经 drizzle 参数化路径时实测发出 `ESCAPE '\'`（未闭合）→ ER_PARSE_ERROR。
           raw 直拼规避模板转义歧义；ESCAPE 子句为常量，无注入面。 */
        sql`${vblogPost.content} LIKE ${like} ${sql.raw("ESCAPE '\\\\'")}`,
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

/**
 * 搜索用户（/search?q=&tab=user；§6.6）：username LIKE '%q%'（同转义）；
 * 游标 id < cursor（id DESC，Q2）；hydrate avatar/bio（extra）。
 * status 不过滤（MVP：banned 用户也可被搜到，进主页可见 status；简化）。
 */
export async function searchUsers(
  q: string,
  opts?: { cursor?: number; limit?: number },
): Promise<SearchUsersResult> {
  const limit = Math.min(Math.max(opts?.limit ?? FEED_PAGE_SIZE, 1), 50);
  const query = q.trim();
  if (!query) return { users: [], nextCursor: null };

  const like = `%${query.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  const cursorCond =
    opts?.cursor !== undefined ? lt(userInfo.id, opts.cursor) : undefined;

  const rows = await db
    .select({
      id: userInfo.id,
      username: userInfo.username,
      vblogId: userInfo.vblogId,
      extra: userInfo.extra,
    })
    .from(userInfo)
    .where(
      and(
        sql`${userInfo.username} LIKE ${like} ${sql.raw("ESCAPE '\\\\'")}`,
        ...(cursorCond ? [cursorCond] : []),
      ),
    )
    .orderBy(desc(userInfo.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore && page.length > 0 ? page[page.length - 1].id : null;

  return {
    users: await Promise.all(
      page.map(async (r) => {
        const extra = r.extra as Record<string, unknown> | null;
        const rawAvatar = extra?.avatar ? String(extra.avatar) : null;
        return {
          userId: r.id,
          username: r.username,
          vblogId: r.vblogId,
          avatar: rawAvatar && isAvatarUrl(rawAvatar)
            ? rawAvatar
            : await resolveAvatar(r.id, rawAvatar),
          bio: extra?.bio ? String(extra.bio) : null,
        };
      }),
    ),
    nextCursor,
  };
}

/* ── V4：deletePost（软删；F11/D13） ───────────────────────── */

/**
 * 软删微博（F11/D13）：deleted_at = nowCst()（UTC+8 墙钟，S9）。
 * - author-only：user_id ≠ me → ok:false 'not-author'（F11「作者删除自己的微博」）；
 * - 计数保留（D5）：like/comment/repost_count 不动（软删保留 FK 链，评论/点赞行留档，
 *   R6 定期清理脚本兜底；GREATEST 防负同理适用复删场景）；
 * - 原博侧 repost_count-1（GREATEST 防负，S8/D5）：若本行是转发行（repost_of_id ≠ null）
 *   且原博未删 → 原博转发数回补（删转发 = 计数对称）；
 * - 已删 → deleted:false（幂等，重复删不报错）；不存在 → ok:false 'not-found'。
 */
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

  // 事务化：软删 + 原博 repost_count-1 同生同灭（D17 ACID）。
  await db.transaction(async (tx) => {
    await tx
      .update(vblogPost)
      .set({ deletedAt: nowCst() })
      .where(eq(vblogPost.id, postId));

    /* 转发行删除 → 原博 repost_count-1（S8/D5；GREATEST 防负；原博已删则跳过） */
    if (post.repostOfId !== null) {
      await tx
        .update(vblogPost)
        .set({ repostCount: sql`GREATEST(${vblogPost.repostCount} - 1, 0)` })
        .where(
          and(
            eq(vblogPost.id, post.repostOfId),
            isNull(vblogPost.deletedAt),
          ),
        );
    }
  });

  return { ok: true, deleted: true };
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
  const parsed = parseContent(content);

  // 事务化（D17 ACID）：post 行 + 图片 + mention + topic/计数 同一事务；
  // 任一步失败整体回滚（不会留下「有帖无话题计数」或「有图无帖」的中间态）。
  const postId = await db.transaction(async (tx) => {
    const ins = await tx
      .insert(vblogPost)
      .values({
        userId: input.userId,
        content,
        visibility,
        imageCount: images.length,
      })
      .$returningId();
    const id = ins[0].id;

    // vblog_post_image（sortOrder = 数组序；thumbUrl = 上传层缩略图，缺省退回原图）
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

    // vblog_mention（username → user_info.id；查不到跳过）
    if (parsed.mentions.length > 0) {
      const users = await tx
        .select({ id: userInfo.id, username: userInfo.username })
        .from(userInfo)
        .where(inArray(userInfo.username, parsed.mentions));
      const byName = new Map(users.map((u) => [u.username, u.id]));
      const rows = parsed.mentions
        .map((name) => ({ postId: id, userId: byName.get(name) ?? null }))
        .filter(
          (m): m is { postId: number; userId: number } => m.userId !== null,
        );
      if (rows.length > 0) await tx.insert(vblogMention).values(rows);
    }

    // vblog_topic（UNIQUE upsert：name '#词' + slug）+ vblog_post_topic
    if (parsed.topics.length > 0) {
      const names = parsed.topics.map(topicName);
      const existing = await tx
        .select({ id: vblogTopic.id, name: vblogTopic.name })
        .from(vblogTopic)
        .where(inArray(vblogTopic.name, names));
      const byName = new Map(existing.map((t) => [t.name, t.id]));

      const missing = names.filter((n) => !byName.has(n));
      if (missing.length > 0) {
        await tx
          .insert(vblogTopic)
          .values(
            missing.map((n) => ({
              name: n,
              /* slug = encodeURIComponent(topicName(word))；n = name（含 #）→ 去两侧 # 取裸词 */
              slug: topicSlug(n.slice(1, -1)),
            })),
          );
        const fresh = await tx
          .select({ id: vblogTopic.id, name: vblogTopic.name })
          .from(vblogTopic)
          .where(inArray(vblogTopic.name, missing));
        for (const t of fresh) byName.set(t.name, t.id);
      }
      const ptRows = names.map((n) => ({
        postId: id,
        topicId: byName.get(n)!,
      }));
      await tx.insert(vblogPostTopic).values(ptRows);
      // D5：topic post_count+1
      await tx
        .update(vblogTopic)
        .set({ postCount: sql`${vblogTopic.postCount} + ${names.length}` })
        .where(inArray(vblogTopic.name, names));
    }

    return id;
  });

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

  // 事务化：评论行 + 主博 comment_count+1 同生同灭（D17 ACID）。
  const id = await db.transaction(async (tx) => {
    const ins = await tx
      .insert(vblogComment)
      .values({ postId: input.postId, userId: input.userId, content })
      .$returningId();

    // D5/S8：comment_count+1（GREATEST 防负）
    await tx
      .update(vblogPost)
      .set({ commentCount: sql`GREATEST(${vblogPost.commentCount} + 1, 0)` })
      .where(eq(vblogPost.id, input.postId));

    return ins[0].id;
  });

  return { ok: true, id };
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

  // 事务化：like 行 + like_count 同生同灭（D17 ACID）。
  // ER_DUP_ENTRY 在事务内捕获 → 事务正常提交（不补计数，并发幂等）。
  const liked = await db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: vblogPostLike.id })
      .from(vblogPostLike)
      .where(
        and(eq(vblogPostLike.postId, postId), eq(vblogPostLike.userId, userId)),
      )
      .limit(1);

    if (existing[0]) {
      // 取消点赞
      await tx
        .delete(vblogPostLike)
        .where(
          and(eq(vblogPostLike.postId, postId), eq(vblogPostLike.userId, userId)),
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
      // 并发已赞（uk_like 挡下）→ 计数不补
    }
    return true;
  });

  return { ok: true, liked, likeCount: await readLikeCount(postId) };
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

  // 事务化：转发行 + 原博 repost_count+1 同生同灭（D17 ACID）。
  const id = await db.transaction(async (tx) => {
    const ins = await tx
      .insert(vblogPost)
      .values({
        userId: input.userId,
        content,
        visibility: "public",
        repostOfId: input.postId,
      })
      .$returningId();

    // D5/S8：原博 repost_count+1（GREATEST 防负）
    await tx
      .update(vblogPost)
      .set({ repostCount: sql`GREATEST(${vblogPost.repostCount} + 1, 0)` })
      .where(eq(vblogPost.id, input.postId));

    return ins[0].id;
  });

  return { ok: true, id };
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
        .map((m) => {
          const mu = mentionUsers.get(m.userId);
          return {
            id: m.userId,
            username: mu?.username ?? "?",
            vblogId: mu?.vblogId ?? "",
          };
        }),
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

/** 作者批量（id → { username, avatar }；avatar = 静态 URL，旧 dataURL 懒迁移） */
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
  // 并发归一：每个作者的头像若还是旧 dataURL → 懒转成静态 URL（写盘+回写，只发生一次）
  const entries = await Promise.all(
    rows.map(async (u) => {
      const extra = u.extra as Record<string, unknown> | null;
      const rawAvatar = extra?.avatar ? String(extra.avatar) : null;
      const avatar =
        rawAvatar && isAvatarUrl(rawAvatar)
          ? rawAvatar
          : await resolveAvatar(u.id, rawAvatar);
      return [u.id, { id: u.id, username: u.username, avatar }] as const;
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