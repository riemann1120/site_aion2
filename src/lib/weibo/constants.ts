/**
 * 论坛（原微博）常量单源——Composer / DAL / actions / 页面共用；改这里即全站生效。
 */

/** 主题正文长度上限（原微博 200 → 论坛 2000） */
export const POST_MAX_CHARS = 2000;

/** 主题标题长度（应用层校验：2–80 字；DB varchar(120) 留余量） */
export const TITLE_MIN_CHARS = 2;
export const TITLE_MAX_CHARS = 80;

/** 转评语长度上限（转发 = 生成一条新主题，正文为转评语） */
export const REPOST_MAX_CHARS = 200;

/** 单帖配图上限 */
export const POST_MAX_IMAGES = 4;

/** 主题列表每页条数 */
export const THREAD_PAGE_SIZE = 20;

/** 帖子内楼层每页条数 */
export const FLOOR_PAGE_SIZE = 20;

/** 兼容旧名：关注/粉丝列表、搜索用户每页条数 */
export const FEED_PAGE_SIZE = 20;

/** 标签（复用 vblog_topic / vblog_post_topic）：每帖最多 3 个，词长 2–16 */
export const TAG_MAX_COUNT = 3;
export const TAG_MIN_CHARS = 2;
export const TAG_MAX_CHARS = 16;

/** 论坛分类（固定枚举，单选必填） */
export const CATEGORIES = [
  { key: "general", label: "综合讨论" },
  { key: "guide", label: "攻略心得" },
  { key: "qa", label: "提问求助" },
  { key: "team", label: "组队招募" },
  { key: "trade", label: "交易市场" },
  { key: "chat", label: "闲聊灌水" },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]["key"];

const CATEGORY_KEYS = new Set<string>(CATEGORIES.map((c) => c.key));

/** 校验分类 key 是否合法 */
export function isValidCategory(v: string): v is CategoryKey {
  return CATEGORY_KEYS.has(v);
}

/** 分类 key → 中文标签（未知兜底「综合讨论」） */
export function categoryLabel(key: string): string {
  return CATEGORIES.find((c) => c.key === key)?.label ?? CATEGORIES[0].label;
}

/** 搜索关键词长度上限（§6.6；超长截断防滥用；LIKE %q% 无索引，q 不宜长） */
export const SEARCH_MAX_CHARS = 50;

/** 评论/楼层字数上限（vblog_comment.content varchar(1000)） */
export const COMMENT_MAX_CHARS = 1000;

/** 正文内联 #话题# 词长度下限/上限（#词# 4–32 字） */
export const TOPIC_LEN_MIN = 4;
export const TOPIC_LEN_MAX = 32;

/** 图片类型白名单（upload.ts MIME → ext） */
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];

/** MIME → 扩展名（带点） */
export const IMAGE_EXT: Record<ImageType, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

/** 单图大小上限（字节） */
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** 缩略图最长边（像素；D4 卡片缩略 w=200 的口径放大一档，兼容 retina） */
export const THUMB_MAX_EDGE = 400;

/** 缩略图 WebP 质量 */
export const THUMB_QUALITY = 78;

/** 图片存储根目录（public/uploads，Q1=A 本地磁盘起步） */
export const UPLOAD_ROOT = "public/uploads";

/** URL 前缀（浏览器访问路径） */
export const UPLOAD_URL_PREFIX = "/uploads";

/**
 * Server Action bodySizeLimit（next.config experimental.serverActions.bodySizeLimit）。
 * 图片以 base64 进 FormData → ×1.37 膨胀；2MB × 1.37 ≈ 2.7MB，默认 1MB 会炸。
 */
export const SERVER_ACTION_BODY_LIMIT = "3MB";
