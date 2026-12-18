/**
 * 微博 Server Actions（vblog_system.md §五.2，V1 + V2）。
 *
 * V1：
 * - createPostAction：登录态（getSessionUserId，无 session → 拒）→
 *   FormData：content（≤200）/ images（≤4，base64 dataURL，客户端 FileReader）→
 *   校验（MIME/size，upload.ts）→ upload.put → createPost（DAL）→
 *   updateTag("vblog-feed")（read-your-own-writes：同响应重渲染，见 server-actions.md）。
 * V2（互动闭环）：
 * - toggleLikeAction(postId) — 点赞 toggle（乐观更新由 ActionBar 侧做）
 * - createCommentAction(postId, content) — 评论（≤1000；无图，C8）
 * - createRepostAction(postId, content) — 转发（转评语必填，≤200）
 * - 安全模型：identity 走 session（客户端只送 change）；全部服务端复核。
 * - bodySizeLimit：next.config experimental.serverActions（图片 base64 ×1.37，3MB）。
 */

"use server";

import { updateTag } from "next/cache";
import { getSessionUserId } from "@/lib/auth/session";
import { getUserById } from "@/lib/auth/dal";
import {
  getFeed,
  getFollowList,
  getFollowerList,
  getPost,
  getTopicPosts,
  getUserPosts,
  searchPosts,
  searchUsers,
  deletePost,
  createPost,
  createComment,
  createRepost,
  toggleFollow,
  toggleLike,
} from "@/lib/weibo/dal";
import {
  COMMENT_MAX_CHARS,
  POST_MAX_CHARS,
  POST_MAX_IMAGES,
  SEARCH_MAX_CHARS,
  type ImageType,
} from "@/lib/weibo/constants";
import type { PostVisibility } from "@/lib/db/schema";
import type {
  CreateCommentResult,
  CreatePostResult,
  CreateRepostResult,
  DeletePostResult,
  FeedPost,
  FollowUserItem,
  SearchUserItem,
  ToggleFollowResult,
  ToggleLikeResult,
} from "@/lib/weibo/types";
import { FEED_PAGE_SIZE } from "@/lib/weibo/constants";
import { isImageSize, isImageType, makeKey, put, remove, thumbKeyOf } from "@/lib/weibo/upload";
import { RATE_RULES, rateLimit, rateLimitMessage } from "@/lib/auth/rate-limit";
import { getRequestMeta } from "@/lib/auth/request-meta";

/** dataURL → { mime, buf }（客户端 FileReader 产出；base64 段）。 */
function dataUrlToParts(
  dataUrl: string,
): { mime: ImageType; buf: Buffer } | null {
  const m = /^data:([\w/-]+);base64,(.+)$/.exec(dataUrl);
  if (!m) return null;
  const mime = m[1];
  if (!isImageType(mime)) return null;
  const buf = Buffer.from(m[2], "base64");
  if (!isImageSize(buf.length)) return null;
  return { mime, buf };
}

/**
 * 发布微博。
 * formData：
 *   - content：正文（trim 后 ≤200）
 *   - images：dataURL（客户端 FileReader 已转；≤4）
 */
export async function createPostAction(
  formData: FormData,
): Promise<CreatePostResult> {
  const userId = await getSessionUserId();
  if (userId === null) return { ok: false, message: "请先登录" };

  const rl = await rateLimit({ ...RATE_RULES.weiboPost, id: String(userId) });
  if (!rl.ok) return { ok: false, message: rateLimitMessage(rl.retryAfter) };

  const content = String(formData.get("content") ?? "");
  if (!content.trim()) return { ok: false, message: "正文不能为空" };
  if (content.trim().length > POST_MAX_CHARS) {
    return { ok: false, message: `正文最多 ${POST_MAX_CHARS} 字` };
  }

  // 可见性（默认 public；仅认 "public"/"private"，其余兜底 public）
  const rawVis = String(formData.get("visibility") ?? "public");
  const visibility: PostVisibility =
    rawVis === "private" ? "private" : "public";

  // 图片：≤4；每图 dataURL → Buffer → upload.put（先全部校验，再落盘）
  const entries = formData
    .getAll("images")
    .filter((v): v is string => typeof v === "string" && v.startsWith("data:"));
  if (entries.length > POST_MAX_IMAGES) {
    return { ok: false, message: `图片最多 ${POST_MAX_IMAGES} 张` };
  }
  const partsList: { mime: ImageType; buf: Buffer }[] = [];
  for (const dataUrl of entries) {
    const parts = dataUrlToParts(dataUrl);
    if (!parts) {
      return { ok: false, message: "图片格式或大小不合法（jpeg/png/webp/gif，≤5MB）" };
    }
    partsList.push(parts);
  }
  const images: string[] = [];
  const thumbUrls: string[] = [];
  const keys: string[] = [];
  try {
    for (const parts of partsList) {
      const key = makeKey(parts.mime);
      const up = await put(key, parts.buf);
      if (!up.ok) {
        await cleanupUploads(keys);
        return up;
      }
      keys.push(up.key);
      images.push(up.url);
      thumbUrls.push(up.thumbUrl);
    }

    const res = await createPost({
      userId,
      content,
      visibility,
      images,
      thumbUrls,
    });
    if (!res.ok) {
      await cleanupUploads(keys);
      return res;
    }

    // read-your-own-writes：updateTag（Server Action 专用；同响应重渲染）
    updateTag("vblog-feed");
    /* V2.5c：取完整原创行回客户端 → feed 顶部乐观插入，免整页 refresh
       （FeedList 为 "use client"，posts 在本地 state，router.refresh/updateTag
       不回填 → 旧行为「发帖后不更新，要刷新页面」）。新帖无评论 → latestComments
       undefined → 裸 ActionBar（合理）。 */
    const post = (await getPost(res.id, userId)) ?? undefined;
    return { ok: true, id: res.id, post };
  } catch (e) {
    // DB 异常等：清理已落盘文件，不留孤儿图
    await cleanupUploads(keys);
    throw e;
  }
}

/** 批量删除已写入的 upload key（含缩略图；失败静默，清理是尽力而为）。 */
async function cleanupUploads(keys: string[]): Promise<void> {
  for (const k of keys) {
    await remove(k);
    const tk = thumbKeyOf(k);
    if (tk !== k) await remove(tk);
  }
}

/* ── V2：点赞 / 评论 / 转发 ───────────────────────────────── */

/** postId → int（FormData 直送；非正整数 → null）。 */
function readPostId(fd: FormData): number | null {
  const n = Number(fd.get("postId"));
  return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * 点赞 toggle（V2）。登录态；返回 { ok, liked, likeCount }——
 * ActionBar 乐观先行，失败回滚靠返回值。
 */
export async function toggleLikeAction(
  postId: number,
): Promise<ToggleLikeResult> {
  const userId = await getSessionUserId();
  if (userId === null) return { ok: false, liked: false, likeCount: 0 };

  const rl = await rateLimit({ ...RATE_RULES.weiboLike, id: String(userId) });
  if (!rl.ok) return { ok: false, liked: false, likeCount: 0 };

  const res = await toggleLike(postId, userId);
  if (res.ok) updateTag("vblog-feed");
  return res;
}

/**
 * 评论（V2）。formData：postId / content（trim ≤1000，C8 无图）。
 */
export async function createCommentAction(
  formData: FormData,
): Promise<CreateCommentResult> {
  const userId = await getSessionUserId();
  if (userId === null) return { ok: false, message: "请先登录" };

  const rl = await rateLimit({ ...RATE_RULES.weiboComment, id: String(userId) });
  if (!rl.ok) return { ok: false, message: rateLimitMessage(rl.retryAfter) };

  const postId = readPostId(formData);
  if (postId === null) return { ok: false, message: "postId 不合法" };

  const content = String(formData.get("content") ?? "").trim();
  if (!content) return { ok: false, message: "评论不能为空" };
  if (content.length > COMMENT_MAX_CHARS) {
    return { ok: false, message: `评论最多 ${COMMENT_MAX_CHARS} 字` };
  }

  const res = await createComment({ postId, userId, content });
  if (res.ok) updateTag("vblog-feed");
  return res;
}

/**
 * 转发（V2）。formData：postId / content（转评语，必填 ≤200）。
 * 转发行 = vblog_post 自引用（D7）；原博 repost_count+1。
 */
export async function createRepostAction(
  formData: FormData,
): Promise<CreateRepostResult> {
  const userId = await getSessionUserId();
  if (userId === null) return { ok: false, message: "请先登录" };

  const rl = await rateLimit({ ...RATE_RULES.weiboRepost, id: String(userId) });
  if (!rl.ok) return { ok: false, message: rateLimitMessage(rl.retryAfter) };

  const postId = readPostId(formData);
  if (postId === null) return { ok: false, message: "postId 不合法" };

  const content = String(formData.get("content") ?? "").trim();
  if (!content) return { ok: false, message: "转评语不能为空" };
  if (content.length > POST_MAX_CHARS) {
    return { ok: false, message: `转评语最多 ${POST_MAX_CHARS} 字` };
  }

  const res = await createRepost({ postId, userId, content });
  if (res.ok) {
    updateTag("vblog-feed");
    /* V2.5c：取完整转发行（含原博摘要 repost）回客户端 → feed 顶部乐观插入，
       免整页 refresh（FeedList 为 "use client"，posts 在本地 state，router.refresh
       不回填 → 旧行为「转发后不更新，要刷新页面」）。新转发无评论 → latestComments
       undefined → 裸 ActionBar（合理）。 */
    const post = (await getPost(res.id, userId)) ?? undefined;
    return { ok: true, id: res.id, post };
  }
  return res;
}

/* ── V3：关注/取关 ───────────────────────────────────────── */

/**
 * 关注/取关 toggle（V3）。登录态；返回 { ok, following, error? }——
 * UserProfileCard 乐观先行（following 翻转），失败回滚靠返回值。
 * 自关（me === target）→ ok:false 'self'（UI 层判，不弹错）。
 */
export async function toggleFollowAction(
  followeeId: number,
): Promise<ToggleFollowResult> {
  const userId = await getSessionUserId();
  if (userId === null) return { ok: false, following: false, error: "auth" };

  const rl = await rateLimit({ ...RATE_RULES.weiboFollow, id: String(userId) });
  if (!rl.ok) return { ok: false, following: false, error: "rate-limit" };

  const res = await toggleFollow(userId, followeeId);
  if (res.ok) updateTag("vblog-feed");
  return res;
}

/* ── V2.5b：feed 追加式「加载更多」 ───────────────────────── */

export type LoadMoreResult =
  | { ok: true; posts: FeedPost[]; nextCursor: number | null; viewerUsername: string | null }
  | { ok: false; message: string };

/**
 * 「加载更多」（V2.5b，追加式）：cursor = 当前已加载末条 id → getFeed(cursor)
 * 取下一页（id < cursor，严格小于，不重复）→ 客户端追加到现有 feed 后面。
 *
 * getFeed/getReposts 游标语义 = id < cursor（严格小于；cursor = 上页末条 id，
 * 天然不含本条）。nextCursor 仅在 hasMore 时非空（到底 → null → 按钮消失）。
 */
export async function loadMoreAction(
  cursor: number,
): Promise<LoadMoreResult> {
  const userId = (await getSessionUserId()) ?? 0;
  const { posts, nextCursor } = await getFeed({
    userId,
    cursor,
    limit: FEED_PAGE_SIZE,
  });
  const viewerRow = userId ? await getUserById(userId) : null;
  return {
    ok: true,
    posts,
    nextCursor,
    viewerUsername: viewerRow?.username ?? null,
  };
}

/* ── V3：话题页「加载更多」 ───────────────────────────────── */

/**
 * 话题页「加载更多」（V3，追加式；同 loadMoreUserPostsAction）：
 * getTopicPosts(topicId, viewerId, cursor) → 下一页（topicId 过滤，S2/S3）。
 * topicId = 话题 id（/topic/<slug> 的 topic；页面槽 RSC 取，下发）。
 */
export async function loadMoreTopicPostsAction(
  topicId: number,
  cursor: number,
): Promise<LoadMoreResult> {
  const viewerId = (await getSessionUserId()) ?? undefined;
  const { posts, nextCursor } = await getTopicPosts(topicId, viewerId, {
    cursor,
    limit: FEED_PAGE_SIZE,
  });
  const viewerRow = viewerId ? await getUserById(viewerId) : null;
  return {
    ok: true,
    posts,
    nextCursor,
    viewerUsername: viewerRow?.username ?? null,
  };
}

/* ── V3：关注/粉丝列表「加载更多」 ────────────────────────── */

/**
 * follow/follower 列表「加载更多」（V3，追加式）：
 * kind=follow → getFollowList(ownerUserId, cursor)；kind=follower → getFollowerList。
 * ownerUserId = 列表 owner（/u/<username> 的 userId；页面槽 RSC 取，下发）。
 */
export type LoadMoreFollowResult =
  | { ok: true; users: FollowUserItem[]; nextCursor: number | null }
  | { ok: false; message: string };

export async function loadMoreFollowAction(
  kind: "follow" | "follower",
  ownerUserId: number,
  cursor: number,
): Promise<LoadMoreFollowResult> {
  const list =
    kind === "follow"
      ? await getFollowList(ownerUserId, { cursor, limit: FEED_PAGE_SIZE })
      : await getFollowerList(ownerUserId, { cursor, limit: FEED_PAGE_SIZE });
  return { ok: true, users: list.users, nextCursor: list.nextCursor };
}

/**
 * 个人主页「加载更多」（V3，追加式；同 loadMoreAction）：
 * getUserPosts(targetUserId, viewerId, cursor) → 下一页（userId 过滤，S2/S3）。
 * targetUserId = 页面 owner（/u/<username>）；viewerId = 当前登录（D24 RSC 取）。
 */
export async function loadMoreUserPostsAction(
  targetUserId: number,
  cursor: number,
): Promise<LoadMoreResult> {
  const viewerId = (await getSessionUserId()) ?? undefined;
  const { posts, nextCursor } = await getUserPosts(targetUserId, viewerId, {
    cursor,
    limit: FEED_PAGE_SIZE,
  });
  const viewerRow = viewerId ? await getUserById(viewerId) : null;
  return {
    ok: true,
    posts,
    nextCursor,
    viewerUsername: viewerRow?.username ?? null,
  };
}

/* ── V4：软删（F11/D13） ──────────────────────────────────── */

/**
 * 软删微博（F11/D13，V4）。登录态；author-only（DAL deletePost 复验 userId）。
 * - deleted:false = 重复删（幂等）；error 'not-author' = 非作者（UI 不显示按钮，兜底）。
 * - updateTag("vblog-feed")：删后 feed 重渲染时 S3 软删过滤自然消失（权威回填；
 *   feed 卡片本地 state 移除由客户端桥/FeedList remove 做，免整页刷新）。
 */
export async function deletePostAction(
  postId: number,
): Promise<DeletePostResult> {
  const userId = await getSessionUserId();
  if (userId === null) return { ok: false, deleted: false, error: "auth" };

  const res = await deletePost(postId, userId);
  if (res.deleted) updateTag("vblog-feed");
  return res;
}

/* ── V4：搜索（/search?q=） ───────────────────────────────── */

/**
 * 搜索页初始/「搜索」（微博 tab）：q trim + 截断（≤SEARCH_MAX_CHARS，防滥用）→
 * searchPosts（S2 可见性门；匿名只 public）。首屏无 cursor。
 */
export async function searchPostsAction(
  q: string,
): Promise<LoadMoreResult> {
  const meta = await getRequestMeta();
  const rl = await rateLimit({ ...RATE_RULES.search, id: meta.ip ?? "unknown" });
  if (!rl.ok) return { ok: false, message: rateLimitMessage(rl.retryAfter) };

  const viewerId = (await getSessionUserId()) ?? undefined;
  const query = q.trim().slice(0, SEARCH_MAX_CHARS);
  const { posts, nextCursor } = await searchPosts(query, viewerId, {
    limit: FEED_PAGE_SIZE,
  });
  const viewerRow = viewerId ? await getUserById(viewerId) : null;
  return {
    ok: true,
    posts,
    nextCursor,
    viewerUsername: viewerRow?.username ?? null,
  };
}

/** 搜索页「加载更多」（微博 tab；追加式，同 loadMoreAction 模式）。 */
export async function loadMoreSearchAction(
  q: string,
  cursor: number,
): Promise<LoadMoreResult> {
  const meta = await getRequestMeta();
  const rl = await rateLimit({ ...RATE_RULES.search, id: meta.ip ?? "unknown" });
  if (!rl.ok) return { ok: false, message: rateLimitMessage(rl.retryAfter) };

  const viewerId = (await getSessionUserId()) ?? undefined;
  const query = q.trim().slice(0, SEARCH_MAX_CHARS);
  const { posts, nextCursor } = await searchPosts(query, viewerId, {
    cursor,
    limit: FEED_PAGE_SIZE,
  });
  const viewerRow = viewerId ? await getUserById(viewerId) : null;
  return {
    ok: true,
    posts,
    nextCursor,
    viewerUsername: viewerRow?.username ?? null,
  };
}

/** 搜索页「加载更多」（用户 tab；追加式）。 */
export type LoadMoreSearchUsersResult =
  | { ok: true; users: SearchUserItem[]; nextCursor: number | null }
  | { ok: false; message: string };

/** 搜索页初始（用户 tab）：q 同截断；首屏无 cursor。 */
export async function searchUsersAction(
  q: string,
): Promise<LoadMoreSearchUsersResult> {
  const meta = await getRequestMeta();
  const rl = await rateLimit({ ...RATE_RULES.search, id: meta.ip ?? "unknown" });
  if (!rl.ok) return { ok: false, message: rateLimitMessage(rl.retryAfter) };

  const query = q.trim().slice(0, SEARCH_MAX_CHARS);
  const { users, nextCursor } = await searchUsers(query, {
    limit: FEED_PAGE_SIZE,
  });
  return { ok: true, users, nextCursor };
}

export async function loadMoreSearchUsersAction(
  q: string,
  cursor: number,
): Promise<LoadMoreSearchUsersResult> {
  const meta = await getRequestMeta();
  const rl = await rateLimit({ ...RATE_RULES.search, id: meta.ip ?? "unknown" });
  if (!rl.ok) return { ok: false, message: rateLimitMessage(rl.retryAfter) };

  const query = q.trim().slice(0, SEARCH_MAX_CHARS);
  const { users, nextCursor } = await searchUsers(query, {
    cursor,
    limit: FEED_PAGE_SIZE,
  });
  return { ok: true, users, nextCursor };
}
