/**
 * user_info.extra 的 TS 约定（与 V1 feed avatar hydrate 对接；schema user_info）。
 *
 * - avatar：头像 dataURL（`data:<mime>;base64,…`，MIME = jpeg/png/webp/gif，
 *   lib/weibo/constants.ts AVATAR_MIME 白名单同源）。
 * - bio：简介（V1 feed 已按此 hydrate；本次仅消费 avatar，bio 留给 U5+）。
 * - extra JSON 可空；读侧统一 `extra?.avatar ? String(extra.avatar) : null`
 *   （weibo/dal.ts hydrate 写法，勿变）。
 */
export interface UserInfoExtra {
  avatar?: string;
  bio?: string;
}

/** extra.avatar 安全读（非法 JSON / 非串 → null；与 weibo/dal hydrate 同语义）。 */
export function extraAvatar(extra: UserInfoExtra | null | undefined): string | null {
  if (!extra || typeof extra !== "object") return null;
  const v = extra.avatar;
  return typeof v === "string" && v.length > 0 ? v : null;
}
