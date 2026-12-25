/**
 * 论坛（原微博）Server Actions。
 *
 * - createPostAction(formData) — 发主题：title / category / tags / content / images
 * - createCommentAction(formData) — 回复（楼层；返回 floor）
 * - createRepostAction(formData) — 转发（生成一条新主题；返回新主题 id）
 * - toggleLikeAction(postId) — 点赞 toggle
 * - toggleFollowAction(followeeId) — 关注/取关
 * - deletePostAction(postId) — 软删（作者本人）
 * - loadMoreFollowAction — 关注/粉丝列表「加载更多」（游标）
 *
 * 安全模型：identity 走 session（客户端只送 change）；全部服务端复核。
 * bodySizeLimit：next.config experimental.serverActions（图片 base64 ×1.37）。
 */

"use server";

import { updateTag } from "next/cache";
import { getSessionUserId } from "@/lib/auth/session";
import {
  createComment,
  createPost,
  createRepost,
  deletePost,
  getFollowList,
  getFollowerList,
  toggleFollow,
  toggleLike,
} from "@/lib/weibo/dal";
import {
  COMMENT_MAX_CHARS,
  POST_MAX_CHARS,
  POST_MAX_IMAGES,
  REPOST_MAX_CHARS,
  TAG_MAX_CHARS,
  TAG_MAX_COUNT,
  TAG_MIN_CHARS,
  TITLE_MAX_CHARS,
  TITLE_MIN_CHARS,
  isValidCategory,
  type ImageType,
} from "@/lib/weibo/constants";
import { normalizeTagWord } from "@/lib/weibo/parse";
import type {
  CreateCommentResult,
  CreatePostResult,
  CreateRepostResult,
  DeletePostResult,
  FollowUserItem,
  ToggleFollowResult,
  ToggleLikeResult,
} from "@/lib/weibo/types";
import {
  isImageSize,
  isImageType,
  makeKey,
  put,
  remove,
  thumbKeyOf,
} from "@/lib/weibo/upload";
import { RATE_RULES, rateLimit, rateLimitMessage } from "@/lib/auth/rate-limit";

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

/** 批量删除已写入的 upload key（含缩略图；失败静默，清理是尽力而为）。 */
async function cleanupUploads(keys: string[]): Promise<void> {
  for (const k of keys) {
    await remove(k);
    const tk = thumbKeyOf(k);
    if (tk !== k) await remove(tk);
  }
}

/**
 * 发主题。
 * formData：
 *   - title：标题（trim 后 2–80 字）
 *   - category：分类 key（6 个固定枚举之一）
 *   - tags：标签（空格/逗号分隔，可选，最多 3 个，每个 2–16 字）
 *   - content：正文（trim 后 ≤2000）
 *   - images：dataURL（客户端 FileReader 已转；≤4）
 */
export async function createPostAction(
  formData: FormData,
): Promise<CreatePostResult> {
  const userId = await getSessionUserId();
  if (userId === null) return { ok: false, message: "请先登录" };

  const rl = await rateLimit({ ...RATE_RULES.weiboPost, id: String(userId) });
  if (!rl.ok) return { ok: false, message: rateLimitMessage(rl.retryAfter) };

  const title = String(formData.get("title") ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (title.length < TITLE_MIN_CHARS || title.length > TITLE_MAX_CHARS) {
    return {
      ok: false,
      message: `标题需 ${TITLE_MIN_CHARS}–${TITLE_MAX_CHARS} 字（当前 ${title.length}）`,
    };
  }

  const category = String(formData.get("category") ?? "general");
  if (!isValidCategory(category)) {
    return { ok: false, message: "请选择分类" };
  }

  // 标签：空格/逗号/顿号分隔；最多 3 个；每个 2–16 字
  const rawTags = String(formData.get("tags") ?? "");
  const pieces = rawTags.split(/[\s,，、]+/).filter(Boolean);
  if (pieces.length > TAG_MAX_COUNT) {
    return { ok: false, message: `标签最多 ${TAG_MAX_COUNT} 个` };
  }
  const tags: string[] = [];
  for (const piece of pieces) {
    const w = normalizeTagWord(piece);
    if (!w) {
      return {
        ok: false,
        message: `标签「${piece}」不合法（每个 ${TAG_MIN_CHARS}–${TAG_MAX_CHARS} 字，不含 # 与空白）`,
      };
    }
    if (!tags.includes(w)) tags.push(w);
  }

  const content = String(formData.get("content") ?? "");
  if (!content.trim()) return { ok: false, message: "正文不能为空" };
  if (content.trim().length > POST_MAX_CHARS) {
    return { ok: false, message: `正文最多 ${POST_MAX_CHARS} 字` };
  }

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
      title,
      category,
      content,
      tags,
      images,
      thumbUrls,
    });
    if (!res.ok) {
      await cleanupUploads(keys);
      return res;
    }

    updateTag("vblog-feed");
    return { ok: true, id: res.id };
  } catch (e) {
    await cleanupUploads(keys);
    throw e;
  }
}

/* ── 互动：点赞 / 回复 / 转发 ─────────────────────────────── */

/** postId → int（FormData 直送；非正整数 → null）。 */
function readPostId(fd: FormData): number | null {
  const n = Number(fd.get("postId"));
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** 点赞 toggle。登录态；返回 { ok, liked, likeCount }。 */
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
 * 回复（楼层）。formData：postId / content（trim ≤1000）。
 * 成功返回 { ok, id, floor }（客户端可跳转到新楼层所在页）。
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
  if (!content) return { ok: false, message: "回复不能为空" };
  if (content.length > COMMENT_MAX_CHARS) {
    return { ok: false, message: `回复最多 ${COMMENT_MAX_CHARS} 字` };
  }

  const res = await createComment({ postId, userId, content });
  if (res.ok) updateTag("vblog-feed");
  return res;
}

/**
 * 转发（生成一条新主题）。formData：postId / content（转评语，必填 ≤200）。
 * 成功返回 { ok, id }（新主题 id → 客户端跳转 /forum/<id>）。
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
  if (content.length > REPOST_MAX_CHARS) {
    return { ok: false, message: `转评语最多 ${REPOST_MAX_CHARS} 字` };
  }

  const res = await createRepost({ postId, userId, content });
  if (res.ok) updateTag("vblog-feed");
  return res;
}

/* ── 关注/取关 ───────────────────────────────────────────── */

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

/* ── 关注/粉丝列表「加载更多」（游标） ────────────────────── */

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
      ? await getFollowList(ownerUserId, { cursor, limit: 20 })
      : await getFollowerList(ownerUserId, { cursor, limit: 20 });
  return { ok: true, users: list.users, nextCursor: list.nextCursor };
}

/* ── 软删（作者本人） ─────────────────────────────────────── */

export async function deletePostAction(
  postId: number,
): Promise<DeletePostResult> {
  const userId = await getSessionUserId();
  if (userId === null) return { ok: false, deleted: false, error: "auth" };

  const res = await deletePost(postId, userId);
  if (res.deleted) updateTag("vblog-feed");
  return res;
}
