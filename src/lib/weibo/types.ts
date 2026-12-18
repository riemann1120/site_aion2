/**
 * 微博系统共享类型（vblog_system.md §四/§五）。
 *
 * "use server" 文件（dal.ts）只能导出 async 函数（TS71011），类型一律住这里；
 * 组件 / actions / dal 三方共用。
 */

import type { PostVisibility } from "@/lib/db/schema";

/* ── FeedPost（PostCard / 详情页载荷） ─────────────────────── */

export interface FeedPostImage {
  url: string;
  thumbUrl: string | null;
}

export interface FeedPostTopic {
  id: number;
  name: string;
  slug: string;
}

export interface FeedPostMention {
  id: number;
  username: string;
  /** vblog 路由标识（D24）：提及链接 /u/<vblogId> 用。 */
  vblogId: string;
}

export interface FeedPostCounts {
  repost: number;
  comment: number;
  like: number;
}

/** PostCard 全量载荷（RSC props；组件不触碰 DAL 内部类型） */
export interface FeedPost {
  id: number;
  content: string;
  visibility: PostVisibility;
  createdAt: Date;
  createdAtLabel: string;
  userId: number;
  username: string;
  avatar: string | null;
  /* ── 转发（D7：repost_of_id 自引用；原博卡片随 V2） ── */
  repostOfId: number | null;
  counts: FeedPostCounts;
  /* ── viewer 互动状态（S8：hydrate 时算） ── */
  likedByMe: boolean;
  repostedByMe: boolean;
  commentedByMe: boolean;
  /* ── 附件 ── */
  images: FeedPostImage[];
  topics: FeedPostTopic[];
  mentions: FeedPostMention[];
  /** V2：转发原博（hydrate；仅 repostOfId ≠ null 时非空） */
  repost?: FeedPost | null;
  /** V2.5：最新 N 条评论预览（hydrate 时算；feed 卡片内联展示；无评论 = 空数组） */
  latestComments?: FeedComment[];
}

/* ── FeedComment（CommentList / feed 预览载荷） ─────────────── */

export interface FeedComment {
  id: number;
  postId: number;
  content: string;
  createdAt: Date;
  createdAtLabel: string;
  userId: number;
  username: string;
  avatar: string | null;
}

/* ── DAL 内部行类型（hydrate 用） ──────────────────────────── */

export interface PostRow {
  id: number;
  userId: number;
  content: string;
  /** schema 列 = varchar(16)（string）；hydrate 时收窄为 PostVisibility */
  visibility: string;
  repostOfId: number | null;
  repostCount: number;
  commentCount: number;
  likeCount: number;
  imageCount: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface AuthorRow {
  id: number;
  username: string;
  avatar: string | null;
}

export interface UserProfile {
  id: number;
  username: string;
  /** vblog 路由标识（D24）：/u/<vblogId> 用。 */
  vblogId: string;
  avatar: string | null;
  bio: string | null;
  postCount: number;
}

/* ── V3：个人主页 / 关注列表载荷 ──────────────────────────── */

export interface FollowUserItem {
  userId: number;
  username: string;
  /** vblog 路由标识（D24）：/u/<vblogId> 用。 */
  vblogId: string;
  avatar: string | null;
  bio: string | null;
  createdAt: Date;
  createdAtLabel: string;
}

export interface ProfileStats {
  postCount: number;
  followCount: number;
  followerCount: number;
}

export interface ProfileResult {
  user: UserProfile;
  isFollowing: boolean;
  stats: ProfileStats;
}

export interface FollowListResult {
  users: FollowUserItem[];
  nextCursor: number | null;
}

/* ── DAL 结果形状 ──────────────────────────────────────────── */

export interface FeedResult {
  posts: FeedPost[];
  nextCursor: number | null;
}

export interface CommentsResult {
  comments: FeedComment[];
  nextCursor: number | null;
}

export interface RepostsResult {
  posts: FeedPost[];
  nextCursor: number | null;
}

export interface CreatePostInput {
  userId: number;
  content: string;
  visibility: PostVisibility;
  /** put 后的 URL（actions/weibo.ts 先 upload.put 再调本 DAL） */
  images?: string[] | null;
  /** 与 images 对齐的缩略图 URL（缺省 = 原图 url） */
  thumbUrls?: string[] | null;
}

export type CreatePostResult =
  | { ok: true; id: number; post?: FeedPost }
  | { ok: false; message: string };

export interface CreateCommentInput {
  postId: number;
  userId: number;
  content: string;
}

export type CreateCommentResult =
  | { ok: true; id: number }
  | { ok: false; message: string };

export interface ToggleLikeResult {
  ok: boolean;
  liked: boolean;
  likeCount: number;
}

/** V3：关注/取关（toggle）；following = toggle 后状态（true = 已关注） */
export interface ToggleFollowResult {
  ok: boolean;
  following: boolean;
  error?: string;
}

export interface CreateRepostInput {
  postId: number; // 原博 id（repostOfId）
  userId: number;
  content: string; // 转评语（必填；≤200，POST_MAX_CHARS）
}

export type CreateRepostResult =
  | { ok: true; id: number; post?: FeedPost }
  | { ok: false; message: string };

/* ── V4：软删（F11/D13） ───────────────────────────────────── */

/** deletePostAction 结果：ok = 调用成功；deleted = 是否真删（重复删 → false）；
 *  error：auth（未登录）/ not-author（非作者，按钮本不显示，兜底）/ not-found。 */
export interface DeletePostResult {
  ok: boolean;
  deleted: boolean;
  error?: string;
}

/* ── V4：搜索（§6.6；MVP LIKE） ────────────────────────────── */

/** 搜索用户行（username LIKE；/search?tab=user） */
export interface SearchUserItem {
  userId: number;
  username: string;
  /** vblog 路由标识（D24）：结果链接 /u/<vblogId> 用。 */
  vblogId: string;
  avatar: string | null;
  bio: string | null;
}

/** searchUsers 结果（游标 = user_info.id，id DESC） */
export interface SearchUsersResult {
  users: SearchUserItem[];
  nextCursor: number | null;
}