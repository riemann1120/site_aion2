/**
 * 迁移执行器 — 跑 drizzle-kit generate 产出的 SQL（约定：generate → 手动 apply）。
 *
 * 用法：npm run migrate [path/to/file.sql]
 *   缺省 = src/lib/db/migrations/ 下最新（字典序）的 .sql。
 *
 * 要点：
 *   - 连接先执行 SET time_zone = '+08:00'（U2f 约定：timestamp→datetime 的
 *     MODIFY 按北京墙钟重释字面量；新表 DEFAULT CURRENT_TIMESTAMP(3) 亦落 CST）。
 *   - 按 `--> statement-breakpoint` 切分、逐条执行
 *     （mysql2.execute 不接受多语句；breakpoint 注释亦须剔除）。
 */

import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";

const MIGRATIONS_DIR = "src/lib/db/migrations";

function latestMigration(): string {
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const last = files[files.length - 1];
  if (!last) throw new Error(`no .sql in ${MIGRATIONS_DIR}`);
  return path.join(MIGRATIONS_DIR, last);
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL not set（--env-file 未生效？）");
  const file = process.argv[2] ? path.resolve(process.argv[2]) : latestMigration();
  const sqlText = readFileSync(file, "utf8");

  const u = new URL(url);
  const c = await mysql.createConnection({
    host: u.hostname,
    port: Number(u.port || 3306),
    user: u.username,
    password: decodeURIComponent(u.password),
    database: u.pathname.slice(1),
    multipleStatements: false,
    connectTimeout: 15000,
    allowPublicKeyRetrieval: true,
  });

  // U2f：钉住北京墙钟语义（对整条迁移连接生效）
  await c.query("SET time_zone = '+08:00'");

  const statements = sqlText
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  console.log(`[migrate] ${file} — ${statements.length} statements`);
  for (const [i, stmt] of statements.entries()) {
    const head = stmt.replace(/\s+/g, " ").slice(0, 90);
    await c.query(stmt);
    console.log(`  ✓ [${i + 1}/${statements.length}] ${head}`);
  }

  await c.end();
  console.log("[migrate] done.");
}

main().catch((e: unknown) => {
  console.error("[migrate] failed:", e);
  process.exitCode = 1;
});
