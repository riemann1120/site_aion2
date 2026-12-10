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
 */

import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  IMAGE_EXT,
  IMAGE_MAX_BYTES,
  IMAGE_TYPES,
  UPLOAD_ROOT,
  UPLOAD_URL_PREFIX,
  type ImageType,
} from "./constants";

/** 上传结果 */
export interface UploadResult {
  ok: true;
  url: string;
  key: string;
}

export type UploadFail = { ok: false; message: string };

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

/**
 * 存图（本地磁盘）。
 * file = Buffer（Server Action 收到的 FormData → Buffer）。
 * key = makeKey() 产出；存 UPLOAD_ROOT/key；返回 URL。
 */
export async function put(key: string, file: Buffer): Promise<UploadResult | UploadFail> {
  const abs = path.join(process.cwd(), UPLOAD_ROOT, key);
  try {
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, file);
    return { ok: true, url: `${UPLOAD_URL_PREFIX}/${key}`, key };
  } catch (err) {
    console.error("[weibo/upload] put failed:", err);
    return { ok: false, message: "图片写入失败" };
  }
}

/** 删图（软引用清理；key 不存在不报错） */
export async function remove(key: string): Promise<boolean> {
  const abs = path.join(process.cwd(), UPLOAD_ROOT, key);
  try {
    await unlink(abs);
    return true;
  } catch {
    return false;
  }
}
