/**
 * user_info.extra 的 TS 约定（与 V1 feed avatar hydrate 对接；schema user_info）。
 *
 * - avatar：头像地址。**现行格式 = 静态文件 URL**（`/uploads/avatars/<id>.webp`，
 *   由 src/lib/avatar.ts 写入）；历史数据可能是旧 dataURL（`data:<mime>;base64,…`），
 *   读侧由 resolveAvatar() 懒转换（写盘 + 回写），见 src/lib/avatar.ts。
 * - bio：简介（V1 feed 已按此 hydrate；本次仅消费 avatar，bio 留给 U5+）。
 * - extra JSON 可空。
 */
export interface UserInfoExtra {
  avatar?: string;
  bio?: string;
}

/**
 * extra.avatar 安全读（非法 JSON / 非串 → null）。
 *
 * 注意：返回的是**原始存储值**——可能是静态 URL，也可能是旧 dataURL。
 * 需要直接放进 `<img src>` 的地方请用 `resolveAvatar()`（src/lib/avatar.ts）归一；
 * 本函数仅用于「非渲染」场景（如账号页原样回显、乐观更新取当前值）。
 */
export function extraAvatar(extra: UserInfoExtra | null | undefined): string | null {
  if (!extra || typeof extra !== "object") return null;
  const v = extra.avatar;
  return typeof v === "string" && v.length > 0 ? v : null;
}
