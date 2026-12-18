/**
 * 头像存储层（静态文件化）——解决「头像 dataURL 在 Feed 里重复内联」的性能问题。
 *
 * 背景：早期把 `extra.avatar` 存成 base64 dataURL（120–280KB/张），
 * 而 Feed 每张卡片、每条评论、每个转发都内联一遍 → /weibo HTML 9.6MB
 * （98.6% 是重复的头像 dataURL），RSC payload 4.8MB。
 *
 * 方案（不改 schema）：`extra.avatar` 改存**静态文件 URL**（`/uploads/avatars/<id>.webp`），
 * 头像由 sharp 压成 ≤128px 的 WebP（约 2–4KB），同一个 URL 在 HTML 里重复出现
 * 也只有几十字节、且浏览器只下载一次（HTTP 缓存）。
 *
 * 读侧兼容：
 * - `extra.avatar` 是 `/uploads/...`（URL）→ 直接返回；
 * - `extra.avatar` 还是旧 dataURL → 懒转换（写盘 + 回写 `extra.avatar`）后返回 URL；
 *   转换失败（脏数据 / sharp 不可用）→ 原样返回 dataURL（不阻断渲染）。
 * 写侧：`setAvatarAction` 解码 dataURL → sharp 转 WebP 存盘 → `extra.avatar = url`。
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { userInfo } from "@/lib/db/schema";

/** 头像最长边（px；显示最大 48px，128 覆盖 retina 3x） */
export const AVATAR_MAX_EDGE = 128;
/** 头像 WebP 质量 */
export const AVATAR_QUALITY = 82;
/** 头像存储目录（public/uploads/avatars） */
export const AVATAR_DIR = "avatars";
/** 头像 URL 前缀 */
export const AVATAR_URL_PREFIX = "/uploads/avatars";

/** 用户头像的静态 URL（按 user id 命名，天然去重） */
export function avatarUrlOf(userId: number): string {
  return `${AVATAR_URL_PREFIX}/${userId}.webp`;
}

/** 判断字符串是否已是静态文件 URL（而非 dataURL） */
export function isAvatarUrl(v: string | null | undefined): boolean {
  return typeof v === "string" && v.startsWith("/");
}

/**
 * 头像 dataURL → 压缩 WebP 落盘 → 返回 URL。
 * 失败返回 null（调用方决定回退）。
 */
export async function saveAvatarFromDataUrl(
  userId: number,
  dataUrl: string,
): Promise<string | null> {
  const m = /^data:([\w\/+.-]+);base64,([\s\S]+)$/.exec(dataUrl);
  if (!m) return null;
  try {
    const buf = Buffer.from(m[2], "base64");
    const webp = await sharp(buf, { animated: false })
      .rotate()
      .resize({
        width: AVATAR_MAX_EDGE,
        height: AVATAR_MAX_EDGE,
        fit: "cover",
        withoutEnlargement: true,
      })
      .webp({ quality: AVATAR_QUALITY })
      .toBuffer();
    const dir = path.join(process.cwd(), "public/uploads", AVATAR_DIR);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, `${userId}.webp`), webp);
    return avatarUrlOf(userId);
  } catch (err) {
    console.error("[avatar] save failed:", err);
    return null;
  }
}

/**
 * 读侧归一：把 `extra.avatar` 归一成可直接放进 `<img src>` 的短 URL。
 *
 * - 已是 URL → 原样返回；
 * - 旧 dataURL → 懒转换（写盘 + 回写 `extra.avatar`，下次直接命中 URL）；
 * - 转换失败 / 空 → null（渲染首字母圆徽）。
 */
export async function resolveAvatar(
  userId: number,
  raw: string | null | undefined,
): Promise<string | null> {
  if (!raw) return null;
  if (isAvatarUrl(raw)) return raw;
  if (!raw.startsWith("data:")) return raw; // 未知形态，原样交给 <img>
  const url = await saveAvatarFromDataUrl(userId, raw);
  if (!url) return raw; // 转换失败：退回 dataURL（不阻断渲染）
  // 回写：只改 avatar 键，保 bio 等其它键（best-effort，失败不影响本次返回）
  try {
    const rows = await db
      .select({ extra: userInfo.extra })
      .from(userInfo)
      .where(eq(userInfo.id, userId))
      .limit(1);
    const extra = (rows[0]?.extra ?? {}) as Record<string, unknown>;
    extra.avatar = url;
    await db
      .update(userInfo)
      .set({ extra })
      .where(eq(userInfo.id, userId));
  } catch (err) {
    console.error("[avatar] writeback failed:", err);
  }
  return url;
}
