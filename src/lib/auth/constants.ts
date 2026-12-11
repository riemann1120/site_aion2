/**
 * 用户中心（U6）常量。
 *
 * - AVATAR_*：头像 dataURL（extra.avatar；weibo/dal avatar hydrate 同源）。
 * - USERNAME_*：用户名规则（与 lib/auth/dal USERNAME_RE 同语义；注册侧用
 *   definitions.ts USERNAME_MAX = 48，改名复用）。
 */

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; /* 2MB（base64 前原始字节） */
export const AVATAR_MAX_DATA_URL = (AVATAR_MAX_BYTES * 4) / 3 + 64; /* base64 膨胀 + dataURL 头 */
export const AVATAR_MIME = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export type AvatarMime = (typeof AVATAR_MIME)[number];

export const USERNAME_MIN = 2;
export const USERNAME_MAX = 48;
