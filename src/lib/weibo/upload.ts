/**
 * 图片上传抽象层（vblog_system.md §五.1 upload.ts，Q1=A）。
 *
 * 接口：put(key, file) → url / remove(key)。
 * MVP 实现 = 本地磁盘（public/uploads/<yyyymm>/<random>.<ext>）；
 * V3 换 OSS 实现时只换本文件（接口不变）。
 *
 * key = 调用方给的相对路径段（如 "202612/ab12cd34ef56.png"），
 * 存到 UPLOAD_ROOT/key，返回 UPLOAD_URL_PREFIX/key。
 *
 * 校验（Composer 侧已做，此处兜底）：
 *   - MIME ∈ IMAGE_TYPES（jpeg/png/webp/gif）
 *   - size ≤ IMAGE_MAX_BYTES（5MB）
 *
 * 缩略图（D4）：sharp（next 可选依赖，已安装）在落盘前把原图缩到 ≤THUMB_MAX_EDGE
 * 转 WebP 存同目录 `<key 去扩展名>.thumb.webp`；sharp 不可用/转码失败 → 退回
 * 原图（thumbUrl = url），上传主流程不受影响。
 */

import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import {
  IMAGE_EXT,
  IMAGE_MAX_BYTES,
  IMAGE_TYPES,
  THUMB_MAX_EDGE,
  THUMB_QUALITY,
  UPLOAD_ROOT,
  UPLOAD_URL_PREFIX,
  type ImageType,
} from "./constants";

/** 上传结果 */
export interface UploadResult {
  ok: true;
  url: string;
  key: string;
  /** 缩略图 URL（转码失败退回原图 url） */
  thumbUrl: string;
}

export type UploadFail = { ok: false; message: string };

/**
 * 上传根目录绝对路径；`key` 为运行时动态段，由 resolveUploadKey 约束在 root 内。
 * 此处显式加 `turbopackIgnore`：用户上传目录是运行时写入内容，
 * 不参与构建期文件追踪（否则 Turbopack 会追踪整个项目，把源码/public 打进 server 输出）。
 */
function uploadRootAbs(): string {
  // 上传目录为运行时写入的用户内容，不参与构建期文件追踪
  return path.join(/*turbopackIgnore: true*/ process.cwd(), UPLOAD_ROOT);
}

/** 把受控相对 key 解析到 UPLOAD_ROOT 内；拒绝路径穿越 / 绝对路径 */
function resolveUploadKey(key: string): string | null {
  if (!key || path.isAbsolute(key) || key.includes("..")) return null;
  const root = uploadRootAbs();
  const abs = path.join(/*turbopackIgnore: true*/ root, key);
  return abs === root || abs.startsWith(root + path.sep) ? abs : null;
}

/** MIME 白名单检查 */
export function isImageType(mime: string): mime is ImageType {
  return (IMAGE_TYPES as readonly string[]).includes(mime);
}

/** 大小检查 */
export function isImageSize(size: number): boolean {
  return size > 0 && size <= IMAGE_MAX_BYTES;
}

/** 生成存储 key：<yyyymm>/<randomBytes(8).hex>.<ext> */
export function makeKey(mime: ImageType, now = new Date()): string {
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const rand = randomBytes(8).toString("hex");
  return `${ym}/${rand}${IMAGE_EXT[mime]}`;
}

/** 缩略图 key（同目录，<basename>.thumb.webp） */
export function thumbKeyOf(key: string): string {
  const dir = path.posix.dirname(key);
  const base = path.posix.basename(key, path.posix.extname(key));
  return dir === "." ? `${base}.thumb.webp` : `${dir}/${base}.thumb.webp`;
}

/** 缩略图转码（失败 → null；调用方退回原图） */
async function makeThumb(buf: Buffer): Promise<Buffer | null> {
  try {
    return await sharp(buf, { animated: false })
      .rotate()
      .resize({
        width: THUMB_MAX_EDGE,
        height: THUMB_MAX_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: THUMB_QUALITY })
      .toBuffer();
  } catch (err) {
    console.error("[weibo/upload] thumb failed:", err);
    return null;
  }
}

/**
 * 存图（本地磁盘）。
 * file = Buffer（Server Action 收到的 FormData → Buffer）。
 * key = makeKey() 产出；存 UPLOAD_ROOT/key；返回 URL（+ thumbUrl）。
 */
export async function put(key: string, file: Buffer): Promise<UploadResult | UploadFail> {
  const abs = resolveUploadKey(key);
  if (!abs) return { ok: false, message: "图片路径不合法" };
  try {
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, file);
  } catch (err) {
    console.error("[weibo/upload] put failed:", err);
    return { ok: false, message: "图片写入失败" };
  }

  const url = `${UPLOAD_URL_PREFIX}/${key}`;
  const thumb = await makeThumb(file);
  if (!thumb) return { ok: true, url, key, thumbUrl: url };

  const thumbKey = thumbKeyOf(key);
  const thumbAbs = resolveUploadKey(thumbKey);
  if (!thumbAbs) return { ok: true, url, key, thumbUrl: url };
  try {
    await writeFile(thumbAbs, thumb);
    return { ok: true, url, key, thumbUrl: `${UPLOAD_URL_PREFIX}/${thumbKey}` };
  } catch (err) {
    console.error("[weibo/upload] thumb write failed:", err);
    return { ok: true, url, key, thumbUrl: url };
  }
}

/** 删图（软引用清理；key 不存在不报错） */
export async function remove(key: string): Promise<boolean> {
  const abs = resolveUploadKey(key);
  if (!abs) return false;
  try {
    await unlink(abs);
    return true;
  } catch {
    return false;
  }
}
