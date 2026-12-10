/**
 * 微博发布 Server Action（vblog_system.md §五.2，V1）。
 *
 * - createPostAction：登录态（getSessionUserId，无 session → 拒）→
 *   FormData：content（≤200）/ images（≤4，base64 dataURL，客户端 FileReader）→
 *   校验（MIME/size，upload.ts）→ upload.put → createPost（DAL）→
 *   updateTag("vblog-feed")（read-your-own-writes：同响应重渲染，见 server-actions.md）。
 * - 安全模型：identity 走 session（客户端只送 change）；content/images 全服务端复核。
 * - bodySizeLimit：next.config experimental.serverActions（图片 base64 ×1.37，3MB）。
 */

"use server";

import { updateTag } from "next/cache";
import { getSessionUserId } from "@/lib/auth/session";
import {
  POST_MAX_CHARS,
  POST_MAX_IMAGES,
  type ImageType,
} from "@/lib/weibo/constants";
import type { PostVisibility } from "@/lib/db/schema";
import { createPost } from "@/lib/weibo/dal";
import { isImageSize, isImageType, makeKey, put } from "@/lib/weibo/upload";

export type CreatePostResult =
  | { ok: true; id: number }
  | { ok: false; message: string };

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

  const content = String(formData.get("content") ?? "");
  if (!content.trim()) return { ok: false, message: "正文不能为空" };
  if (content.trim().length > POST_MAX_CHARS) {
    return { ok: false, message: `正文最多 ${POST_MAX_CHARS} 字` };
  }

  // 可见性（默认 public；仅认 "public"/"private"，其余兜底 public）
  const rawVis = String(formData.get("visibility") ?? "public");
  const visibility: PostVisibility =
    rawVis === "private" ? "private" : "public";

  // 图片：≤4；每图 dataURL → Buffer → upload.put
  const entries = formData
    .getAll("images")
    .filter((v): v is string => typeof v === "string" && v.startsWith("data:"));
  if (entries.length > POST_MAX_IMAGES) {
    return { ok: false, message: `图片最多 ${POST_MAX_IMAGES} 张` };
  }
  const images: string[] = [];
  for (const dataUrl of entries) {
    const parts = dataUrlToParts(dataUrl);
    if (!parts) {
      return { ok: false, message: "图片格式或大小不合法（jpeg/png/webp/gif，≤5MB）" };
    }
    const key = makeKey(parts.mime);
    const up = await put(key, parts.buf);
    if (!up.ok) return up;
    images.push(up.url);
  }

  const res = await createPost({
    userId,
    content,
    visibility,
    images,
  });
  if (!res.ok) return res;

  // read-your-own-writes：updateTag（Server Action 专用；同响应重渲染）
  updateTag("vblog-feed");
  return { ok: true, id: res.id };
}
