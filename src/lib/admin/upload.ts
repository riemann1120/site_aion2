/**
 * 后台图片上传存储层（admin_system.md §6.1 / P3）。
 *
 * 与 `src/lib/weibo/upload.ts` 同款管线（本地磁盘 + sharp WebP 重编码 + 缩略图），
 * 但落在独立目录 `public/uploads/events/`，供活动 / 新闻封面使用：
 *   - 线上 nginx `location ^~ /uploads/` 直出 → 上传即写即服务，不触发 next build / 重启；
 *   - 入库只存相对 URL（`/uploads/events/<yyyymm>/<hex>.webp`），与 Next 缓存解耦；
 *   - 校验：MIME/编码白名单 + 实际图片格式（sharp metadata）+ 大小 ≤ 5MB；
 *   - 原图重编码为 ≤1920px WebP q82（剥离 EXIF / 方向归一），另存 ≤400px `.thumb.webp` q78。
 *
 * 目录权限：新建目录 0755 / 文件 0644，保证 nginx worker（other）可穿越读取。
 */

import { randomBytes } from "node:crypto";
import { chmod, mkdir, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { IMAGE_MAX_BYTES, THUMB_MAX_EDGE, THUMB_QUALITY } from "@/lib/weibo/constants";
import { isImageType, thumbKeyOf } from "@/lib/weibo/upload";
import { UPLOAD_ROOT, UPLOAD_URL_PREFIX } from "@/lib/weibo/constants";

export const EVENT_UPLOAD_DIR = "events";
export const EVENT_UPLOAD_URL_PREFIX = `${UPLOAD_URL_PREFIX}/${EVENT_UPLOAD_DIR}`;
export const EVENT_IMAGE_MAX_BYTES = IMAGE_MAX_BYTES;
export const EVENT_IMAGE_MAX_EDGE = 1920;
export const EVENT_IMAGE_QUALITY = 82;
/** 图库最多返回的张数（按修改时间倒序） */
export const EVENT_IMAGE_LIST_LIMIT = 120;

/** sharp 可解码且允许的格式（拒绝 SVG / 文本伪装） */
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "gif"]);
/** 生成文件名格式（防遍历：只认自己生成的 key） */
const KEY_RE = /^\d{6}\/[a-f0-9]{16}\.webp$/;

export interface EventImageItem {
  url: string;
  thumbUrl: string;
  name: string;
  bytes: number;
  modifiedAtMs: number;
}

export interface EventImageUploadResult {
  ok: true;
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
  bytes: number;
}

export type EventImageUploadFail = { ok: false; message: string };

function eventDirAbs(): string {
  return path.join(process.cwd(), UPLOAD_ROOT, EVENT_UPLOAD_DIR);
}

/** 生成 key：<yyyymm>/<randomBytes(8).hex>.webp */
function makeKey(now = new Date()): string {
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  return `${ym}/${randomBytes(8).toString("hex")}.webp`;
}

/**
 * 上传一张图片：校验 → WebP 重编码 → 写原图 + 缩略图 → 返回 URL。
 */
export async function uploadEventImage(
  buffer: Buffer,
  mime?: string,
): Promise<EventImageUploadResult | EventImageUploadFail> {
  if (buffer.length === 0) return { ok: false, message: "图片内容为空" };
  if (buffer.length > EVENT_IMAGE_MAX_BYTES) {
    return { ok: false, message: "图片超过 5MB 上限，请压缩后再上传" };
  }
  if (!mime || !isImageType(mime)) {
    return { ok: false, message: "仅支持 JPG / PNG / WebP / GIF 格式" };
  }

  let width = 0;
  let height = 0;
  let webp: Buffer;
  try {
    const src = sharp(buffer, { animated: false });
    const meta = await src.metadata();
    if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) {
      return { ok: false, message: "仅支持 JPG / PNG / WebP / GIF 格式" };
    }
    const encoded = await src
      .rotate()
      .resize({
        width: EVENT_IMAGE_MAX_EDGE,
        height: EVENT_IMAGE_MAX_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: EVENT_IMAGE_QUALITY })
      .toBuffer({ resolveWithObject: true });
    webp = encoded.data;
    width = encoded.info.width;
    height = encoded.info.height;
  } catch (err) {
    console.error("[admin/upload] decode/encode failed:", err);
    return { ok: false, message: "图片解析失败，请确认文件未损坏" };
  }

  const key = makeKey();
  const abs = path.join(eventDirAbs(), key);
  const dir = path.dirname(abs);
  try {
    await mkdir(dir, { recursive: true, mode: 0o755 });
    // 已存在但权限偏紧时补一次（best-effort，nginx worker 需 o+x 穿越）
    await chmod(dir, 0o755).catch(() => {});
    await chmod(eventDirAbs(), 0o755).catch(() => {});
    await writeFile(abs, webp, { mode: 0o644 });
  } catch (err) {
    console.error("[admin/upload] write failed:", err);
    return { ok: false, message: "图片写入失败，请检查磁盘权限" };
  }

  let thumbUrl = `${EVENT_UPLOAD_URL_PREFIX}/${key}`;
  try {
    const thumb = await sharp(webp)
      .resize({
        width: THUMB_MAX_EDGE,
        height: THUMB_MAX_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: THUMB_QUALITY })
      .toBuffer();
    const thumbKey = thumbKeyOf(key);
    const thumbAbs = path.join(eventDirAbs(), thumbKey);
    await writeFile(thumbAbs, thumb, { mode: 0o644 });
    thumbUrl = `${EVENT_UPLOAD_URL_PREFIX}/${thumbKey}`;
  } catch (err) {
    console.error("[admin/upload] thumb failed:", err);
    // 缩略图失败不阻断主流程，退回原图 URL
  }

  return {
    ok: true,
    url: `${EVENT_UPLOAD_URL_PREFIX}/${key}`,
    thumbUrl,
    width,
    height,
    bytes: webp.length,
  };
}

/** 列出已上传的封面图（按修改时间倒序；不含缩略图自身） */
export async function listEventImages(): Promise<EventImageItem[]> {
  let months: string[];
  try {
    months = (await readdir(eventDirAbs(), { withFileTypes: true }))
      .filter((d) => d.isDirectory() && /^\d{6}$/.test(d.name))
      .map((d) => d.name);
  } catch {
    return [];
  }

  const items: EventImageItem[] = [];
  for (const ym of months) {
    let files: string[];
    try {
      files = await readdir(path.join(eventDirAbs(), ym));
    } catch {
      continue;
    }
    for (const name of files) {
      const key = `${ym}/${name}`;
      if (!KEY_RE.test(key)) continue;
      try {
        const st = await stat(path.join(eventDirAbs(), key));
        const thumbKey = thumbKeyOf(key);
        let hasThumb = false;
        try {
          await stat(path.join(eventDirAbs(), thumbKey));
          hasThumb = true;
        } catch {
          /* 无缩略图退回原图 */
        }
        items.push({
          url: `${EVENT_UPLOAD_URL_PREFIX}/${key}`,
          thumbUrl: hasThumb
            ? `${EVENT_UPLOAD_URL_PREFIX}/${thumbKey}`
            : `${EVENT_UPLOAD_URL_PREFIX}/${key}`,
          name,
          bytes: st.size,
          modifiedAtMs: st.mtimeMs,
        });
      } catch {
        /* 并发删除 / 坏文件跳过 */
      }
    }
  }

  return items.sort((a, b) => b.modifiedAtMs - a.modifiedAtMs).slice(0, EVENT_IMAGE_LIST_LIMIT);
}
