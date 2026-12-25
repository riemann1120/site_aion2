/**
 * 论坛（原微博）共享类型。
 *
 * "use server" 文件（dal.ts）只能导出 async 函数（TS71011），类型一律住这里；
 * 组件 / actions / dal 三方共用。
 */

import type { PostVisibility } from "@/lib/db/schema";

/* ── 主题 / 帖子载荷 ──────────────────────────────────────── */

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

/** 主题详情载荷（/forum/[id] 主楼；RSC props） */
export interface FeedPost {
  id: number;
  title: string;
  category: string;
  content: string;
  visibility: PostVisibility;
  createdAt: Date;
  createdAtLabel: string;
  userId: number;
  username: string;
  /** vblog 路由标识：作者链接 /u/<vblogId> */
  vblogId: string;
  avatar: string | null;
  repostOfId: number | null;
  isPinned: boolean;
  isLocked: boolean;
  counts: FeedPostCounts;
  /* ── viewer 互动状态 ── */
  likedByMe: boolean;
  repostedByMe: boolean;
  commentedByMe: boolean;
  /* ── 附件 ── */
  images: FeedPostImage[];
  topics: FeedPostTopic[];
  mentions: FeedPostMention[];
  /** 转发原帖（仅 repostOfId ≠ null 时非空；一层） */
  repost?: FeedPost | null;
}

/** 楼层（原评论；floor = 楼层号，1 起） */
export interface FeedComment {
  id: number;
  postId: number;
  floor: number;
  content: string;
  createdAt: Date;
  createdAtLabel: string;
  userId: number;
  username: string;
  /** vblog 路由标识：作者链接 /u/<vblogId> */
  vblogId: string;
  avatar: string | null;
}

/* ── 列表页载荷（ThreadRow） ──────────────────────────────── */

export interface ThreadAuthor {
  userId: number;
  username: string;
  vblogId: string;
  avatar: string | null;
}

/** 主题列表行（/forum、/topic、/search、个人主页共用） */
export interface ThreadSummary {
  id: number;
  title: string;
  category: string;
  tags: FeedPostTopic[];
  author: ThreadAuthor;
  counts: {
    comment: number;
    like: number;
    repost: number;
  };
  imageCount: number;
  isPinned: boolean;
  isLocked: boolean;
  visibility: PostVisibility;
  /** 非空 = 这是转发主题（列表带「转」标） */
  repostOfId: number | null;
  createdAt: Date;
  createdAtLabel: string;
  lastReplyAt: Date;
  lastReplyAtLabel: string;
  lastReplyUserId: number | null;
  lastReplyUsername: string | null;
}

export interface ThreadListResult {
  threads: ThreadSummary[];
  total: number;
  page: number;
  pageCount: number;
}

export interface FloorsResult {
  comments: FeedComment[];
  total: number;
  page: number;
  pageCount: number;
}

/* ── DAL 内部行类型（hydrate 用） ──────────────────────────── */

export interface PostRow {
  id: number;
  userId: number;
  title: string;
  category: string;
  content: string;
  /** schema 列 = varchar(16)（string）；hydrate 时收窄为 PostVisibility */
  visibility: string;
  repostOfId: number | null;
  repostCount: number;
  commentCount: number;
  likeCount: number;
  imageCount: number;
  isPinned: number;
  isLocked: number;
  lastReplyAt: Date;
  lastReplyUserId: number | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface AuthorRow {
  id: number;
  username: string;
  vblogId: string;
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

/* ── 个人主页 / 关注列表载荷 ──────────────────────────────── */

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

/* ── 写路径入参 / 结果 ─────────────────────────────────────── */

export interface CreatePostInput {
  userId: number;
  title: string;
  category: string;
  content: string;
  /** 显式标签（裸词，不含 #；0–3 个） */
  tags?: string[] | null;
  /** put 后的 URL（actions/weibo.ts 先 upload.put 再调本 DAL） */
  images?: string[] | null;
  /** 与 images 对齐的缩略图 URL（缺省 = 原图 url） */
  thumbUrls?: string[] | null;
}

export type CreatePostResult =
  | { ok: true; id: number }
  | { ok: false; message: string };

export interface CreateCommentInput {
  postId: number;
  userId: number;
  content: string;
}

export type CreateCommentResult =
  | { ok: true; id: number; floor: number }
  | { ok: false; message: string };

export interface ToggleLikeResult {
  ok: boolean;
  liked: boolean;
  likeCount: number;
}

/** 关注/取关（toggle）；following = toggle 后状态（true = 已关注） */
export interface ToggleFollowResult {
  ok: boolean;
  following: boolean;
  error?: string;
}

export interface CreateRepostInput {
  postId: number; // 原主题 id（repostOfId）
  userId: number;
  content: string; // 转评语（必填；≤REPOST_MAX_CHARS）
}

export type CreateRepostResult =
  | { ok: true; id: number }
  | { ok: false; message: string };

/** 软删（作者本人） */
export interface DeletePostResult {
  ok: boolean;
  deleted: boolean;
  error?: string;
}

/* ── 搜索（/search?q=） ───────────────────────────────────── */

/** 搜索用户行（username LIKE；/search?tab=user） */
export interface SearchUserItem {
  userId: number;
  username: string;
  /** vblog 路由标识（D24）：结果链接 /u/<vblogId> 用。 */
  vblogId: string;
  avatar: string | null;
  bio: string | null;
}

export interface SearchUsersResult {
  users: SearchUserItem[];
  total: number;
  page: number;
  pageCount: number;
}
