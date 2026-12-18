/**
 * 历史头像回填（幂等）：把 user_info.extra.avatar 的 base64 dataURL
 * 转成静态 WebP（public/uploads/avatars/<id>.webp），extra.avatar 改存 URL。
 *
 * 用法：
 *   npm run backfill:avatars            # 执行
 *   npm run backfill:avatars -- --dry-run   # 只看要处理哪些用户
 *
 * 幂等：已是 URL / 无头像 → skip；重复跑安全。
 * 失败（sharp 不可用 / 脏数据）→ 该用户跳过并计数，不中断；退出码 1。
 *
 * 背景：Feed 页 9.6MB 里 9.5MB 是重复内联的头像 dataURL（见 src/lib/avatar.ts）。
 */

import mysql from "mysql2/promise";
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const MAX_EDGE = 128;
const QUALITY = 82;
const OUT_DIR = path.join(process.cwd(), "public/uploads/avatars");

interface Row {
  id: number;
  username: string;
  avatar: string | null;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const conn = await mysql.createConnection(process.env.DATABASE_URL!);

  const [rows] = await conn.query<mysql.RowDataPacket[]>(
    `SELECT id, username, JSON_UNQUOTE(JSON_EXTRACT(extra, '$.avatar')) AS avatar
       FROM user_info
      WHERE extra IS NOT NULL
        AND JSON_CONTAINS_PATH(extra, 'one', '$.avatar')
      ORDER BY id`,
  );
  const list = rows as unknown as Row[];

  let made = 0;
  let skipped = 0;
  let failed = 0;
  let savedBytes = 0;

  if (!dryRun) await mkdir(OUT_DIR, { recursive: true });

  for (const r of list) {
    const av = r.avatar;
    if (!av) {
      skipped++;
      continue;
    }
    if (av.startsWith("/")) {
      skipped++;
      continue;
    }
    if (!av.startsWith("data:")) {
      skipped++;
      continue;
    }
    const m = /^data:([\w\/+.-]+);base64,([\s\S]+)$/.exec(av);
    if (!m) {
      console.log(`  [skip] user ${r.id} ${r.username}: 非法 dataURL`);
      skipped++;
      continue;
    }
    try {
      const buf = Buffer.from(m[2], "base64");
      if (dryRun) {
        console.log(
          `  [dry] user ${r.id} ${r.username}: dataURL ${av.length}B → ${r.id}.webp`,
        );
        made++;
        continue;
      }
      const webp = await sharp(buf, { animated: false })
        .rotate()
        .resize({
          width: MAX_EDGE,
          height: MAX_EDGE,
          fit: "cover",
          withoutEnlargement: true,
        })
        .webp({ quality: QUALITY })
        .toBuffer();
      const file = path.join(OUT_DIR, `${r.id}.webp`);
      await writeFile(file, webp);
      const url = `/uploads/avatars/${r.id}.webp`;
      await conn.query(
        `UPDATE user_info SET extra = JSON_SET(extra, '$.avatar', ?) WHERE id = ?`,
        [url, r.id],
      );
      savedBytes += av.length - url.length;
      made++;
      console.log(
        `  [ok] user ${r.id} ${r.username}: ${av.length}B → ${webp.length}B (${url})`,
      );
    } catch (err) {
      failed++;
      console.error(`  [fail] user ${r.id} ${r.username}:`, err);
    }
  }

  console.log(
    `\n[backfill-avatars] ${dryRun ? "(dry-run) " : ""}made=${made} skipped=${skipped} failed=${failed}` +
      (dryRun ? "" : ` saved≈${Math.round(savedBytes / 1024)}KB`),
  );
  await conn.end();
  if (failed > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
