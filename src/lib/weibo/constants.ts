/**
 * 微博系统常量单源（vblog_system.md §五.1 Q3/Q5）——
 * Composer / DAL / actions / FEED 共用；改这里即全站生效。
 */

/** 单条微博正文字数上限（Q3） */
export const POST_MAX_CHARS = 200;

/** 单条微博配图上限（Q3） */
export const POST_MAX_IMAGES = 4;

/** Feed 每页条数（Q5） */
export const FEED_PAGE_SIZE = 20;

/** Feed 卡片内联评论预览条数（V2.5：feed 底部最新 N 条，点「共 N 条」进详情页） */
export const FEED_COMMENT_PREVIEW = 3;

/** 搜索关键词长度上限（§6.6；超长截断防滥用；LIKE %q% 无索引，q 不宜长） */
export const SEARCH_MAX_CHARS = 50;

/** 评论字数上限（vblog_comment.content varchar(1000)；V2） */
export const COMMENT_MAX_CHARS = 1000;

/** 话题词长度下限（Q4：#词# 4–32 字） */
export const TOPIC_LEN_MIN = 4;

/** 话题词长度上限（Q4） */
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
