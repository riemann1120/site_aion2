/**
 * 历史图片缩略图回填（一次性 / 幂等）：给旧帖的原图补 `.thumb.webp` 并回填
 * `vblog_post_image.thumb_url`。
 *
 * 背景：缩略图（sharp → ≤400 边 WebP q78）是 V2 之后才加的；之前上传的图片
 * `thumb_url` 仍指向原图（≈1MB JPEG），Feed 卡片直接加载原图 → 慢。
 * 本脚本对「thumb_url 未指向 .thumb.webp」的行：读原图 → sharp 生成
 * `<basename>.thumb.webp` → 写盘 → UPDATE thumb_url；原图保留（点开看大图）。
 *
 * 幂等：已是 .thumb.webp 且文件存在 → 跳过；缩略图文件已存在 → 只补 DB；
 * sharp 失败/原图缺失 → 记 skip 不中断。纯本地文件 + DB，不依赖 Next。
 *
 * 用法：
 *   node --env-file=.env.local --import tsx scripts/backfill-thumbs.ts --dry-run
 *   node --env-file=.env.local --import tsx scripts/backfill-thumbs.ts
 * （或 npm run backfill:thumbs [-- --dry-run]）
 */

import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import mysql from "mysql2/promise";
import sharp from "sharp";
import {
  THUMB_MAX_EDGE,
  THUMB_QUALITY,
  UPLOAD_ROOT,
  UPLOAD_URL_PREFIX,
} from "../src/lib/weibo/constants";

const DRY = process.argv.includes("--dry-run");

/** URL 前缀 → 磁盘绝对路径（仅接受 /uploads/ 前缀；S5 口径） */
function absOf(url: string): string | null {
  if (!url.startsWith(`${UPLOAD_URL_PREFIX}/`)) return null;
  const rel = url.slice(UPLOAD_URL_PREFIX.length + 1);
  return path.join(process.cwd(), UPLOAD_ROOT, rel);
}

/** 缩略图 URL：同目录 <basename>.thumb.webp */
function thumbUrlOf(url: string): string {
  const dir = path.posix.dirname(url);
  const base = path.posix.basename(url, path.posix.extname(url));
  return `${dir}/${base}.thumb.webp`;
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL not set（--env-file 未生效？）");

  const u = new URL(url);
  const conn = await mysql.createConnection({
    host: u.hostname,
    port: Number(u.port || 3306),
    user: u.username,
    password: decodeURIComponent(u.password),
    database: u.pathname.slice(1),
    allowPublicKeyRetrieval: true,
  });

  const [rows] = (await conn.query(
    "SELECT id, url, thumb_url FROM vblog_post_image ORDER BY id",
  )) as [Array<{ id: number; url: string; thumb_url: string | null }>, unknown];

  console.log(`images: ${rows.length}${DRY ? "  (DRY RUN)" : ""}`);

  let made = 0;
  let dbOnly = 0;
  let skipped = 0;
  let failed = 0;
  let savedBytes = 0;

  for (const r of rows) {
    const wantThumb = thumbUrlOf(r.url);
    // 已指向 .thumb.webp：文件在 → 跳过；文件不在 → 下面按「需生成」处理
    const thumbAbs = absOf(wantThumb);
    const srcAbs = absOf(r.url);
    if (!srcAbs || !thumbAbs) {
      console.log(`  · #${r.id} skip（非 /uploads/ 前缀）: ${r.url}`);
      skipped++;
      continue;
    }
    const already = r.thumb_url === wantThumb;
    if (already && existsSync(thumbAbs)) {
      skipped++;
      continue;
    }
    if (existsSync(thumbAbs)) {
      // 缩略图文件已在（如上次中断）→ 只补 DB
      if (!DRY) {
        await conn.query(
          "UPDATE vblog_post_image SET thumb_url = ? WHERE id = ?",
          [wantThumb, r.id],
        );
      }
      console.log(`  ✓ #${r.id} thumb exists → db only: ${wantThumb}`);
      dbOnly++;
      continue;
    }
    if (!existsSync(srcAbs)) {
      console.log(`  · #${r.id} skip（原图缺失）: ${r.url}`);
      skipped++;
      continue;
    }
    try {
      const src = await readFile(srcAbs);
      const buf = await sharp(src, { animated: false })
        .rotate()
        .resize({
          width: THUMB_MAX_EDGE,
          height: THUMB_MAX_EDGE,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: THUMB_QUALITY })
        .toBuffer();
      if (!DRY) {
        await writeFile(thumbAbs, buf);
        await conn.query(
          "UPDATE vblog_post_image SET thumb_url = ? WHERE id = ?",
          [wantThumb, r.id],
        );
      }
      savedBytes += src.length - buf.length;
      console.log(
        `  ✓ #${r.id} ${(src.length / 1024).toFixed(0)}KB → ${(buf.length / 1024).toFixed(0)}KB  ${wantThumb}`,
      );
      made++;
    } catch (e) {
      console.error(`  ✗ #${r.id} failed: ${(e as Error).message}`);
      failed++;
    }
  }

  console.log(
    `done: made=${made} dbOnly=${dbOnly} skipped=${skipped} failed=${failed}  saved≈${(savedBytes / 1024).toFixed(0)}KB${DRY ? "  (DRY RUN, 未写盘未写库)" : ""}`,
  );
  await conn.end();
  if (failed > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
