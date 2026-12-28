/**
 * 活动系统初始内容种子（backfill）— 2026-12-28 部署包（scripts/deploy/2026-12-28/）。
 *
 *   前提：先执行 migrate.ts（event_activity / event_news 两表已就位）。
 *   顺序：npm run migrate:events [-- --dry-run] → npm run backfill:events [-- --dry-run]
 *
 * 与本地 `npm run seed:events` 的区别：
 *   - seed:events      按 slug upsert（覆盖为种子定义）—— 仅本地开发/演示反复迭代用；
 *   - backfill:events  **只补缺、不覆盖**（slug 已存在则跳过）—— 线上安全：
 *                      重跑不会冲掉后台/人工改过的标题、时间、状态等。
 *
 * 数据源：scripts/seed-events-data.ts（与 seed:events 同一份数据）。
 * 时间语义：伪 UTC Date → 'YYYY-MM-DD HH:mm:ss.SSS' 北京墙钟字面量（U2f），与 drizzle 写入一致；
 *           连接先 SET time_zone = '+08:00'。
 *
 * 用法（生产机，仓库根目录）：
 *   npm run backfill:events -- --dry-run   # 预览将写入的行，不写库
 *   npm run backfill:events               # 写入缺失行 + 回读核验
 *
 * 无密钥字面量（密码经 DATABASE_URL env）；幂等可重跑（重跑 = 0 行待写入）。
 */

import mysql from "mysql2/promise";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { activities, news } from "../../seed-events-data";

type InfoRow = Record<string, string | number | null>;
type SeedRow = Record<string, unknown>;

function loadEnvLocalIfMissing(): void {
  if (process.env.DATABASE_URL) return;
  const file = resolve(process.cwd(), ".env.local");
  if (!existsSync(file)) return;
  for (const raw of readFileSync(file, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) process.env[key] = val;
  }
}

/** camelCase → snake_case（isFeatured → is_featured） */
function toSnake(k: string): string {
  return k.replace(/[A-Z]/g, (ch) => `_${ch.toLowerCase()}`);
}

/** 伪 UTC Date → 北京墙钟字面量（与 drizzle mysql-core 的 toISOString 写入同口径） */
function cstLiteral(v: unknown): unknown {
  if (v === undefined) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 23).replace("T", " ");
  return v;
}

interface SeedPlan {
  table: string;
  rows: SeedRow[];
  /** 业务唯一键列（用于判断「已存在」） */
  keyColumn: string;
}

const PLANS: SeedPlan[] = [
  { table: "event_activity", rows: activities as unknown as SeedRow[], keyColumn: "slug" },
  { table: "event_news", rows: news as unknown as SeedRow[], keyColumn: "slug" },
];

async function tableExists(c: mysql.Connection, table: string): Promise<boolean> {
  const [rows] = (await c.query(
    `SELECT TABLE_NAME AS k FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [table],
  )) as [InfoRow[], unknown];
  return rows.length > 0;
}

async function countOf(c: mysql.Connection, sql: string, params: unknown[] = []): Promise<number> {
  const [rows] = (await c.query(sql, params)) as [InfoRow[], unknown];
  return Number(rows[0]?.n ?? 0);
}

async function main(): Promise<void> {
  loadEnvLocalIfMissing();
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL not set（.env.local / --env-file？）");
  const dryRun = process.argv.includes("--dry-run");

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
  await c.query("SET time_zone = '+08:00'");

  console.log(
    `[backfill:events] target = ${u.pathname.slice(1)} · mode = ${dryRun ? "DRY-RUN（只读）" : "APPLY"}`,
  );

  // 前置检查：两表须已建（migrate:events）
  const missingTables: string[] = [];
  for (const p of PLANS) {
    if (!(await tableExists(c, p.table))) missingTables.push(p.table);
  }
  if (missingTables.length > 0) {
    await c.end();
    throw new Error(`表缺失 [${missingTables.join(", ")}] — 先执行 npm run migrate:events`);
  }

  let totalTodo = 0;
  let totalInserted = 0;
  for (const plan of PLANS) {
    const keys = plan.rows.map((r) => String(r[plan.keyColumn]));
    const placeholders = keys.map(() => "?").join(",");
    const [existingRows] = (await c.query(
      `SELECT \`${plan.keyColumn}\` AS k FROM \`${plan.table}\` WHERE \`${plan.keyColumn}\` IN (${placeholders})`,
      keys,
    )) as [InfoRow[], unknown];
    const existing = new Set(existingRows.map((r) => String(r.k)));
    const missing = plan.rows.filter((r) => !existing.has(String(r[plan.keyColumn])));
    totalTodo += missing.length;

    console.log(`  ${dryRun ? "[dry]" : "  "} ${plan.table}: 种子 ${plan.rows.length} 行 / 已存在 ${existing.size} 行 / 待写入 ${missing.length} 行`);

    for (const row of missing) {
      const cols = Object.keys(row);
      const colSql = cols.map((k) => `\`${toSnake(k)}\``).join(", ");
      const valSql = cols.map(() => "?").join(", ");
      const vals = cols.map((k) => cstLiteral(row[k]));
      console.log(
        `       ${dryRun ? "[dry] " : "      + "}${plan.keyColumn}=${String(row[plan.keyColumn])} · ${String(row.title ?? "")}`,
      );
      if (!dryRun) {
        // 只补缺：slug 唯一键冲突时忽略（并发/重跑安全）
        const [res] = (await c.query(
          `INSERT IGNORE INTO \`${plan.table}\` (${colSql}) VALUES (${valSql})`,
          vals,
        )) as [mysql.ResultSetHeader, unknown];
        totalInserted += Number(res.affectedRows ?? 0);
      }
    }
  }

  if (!dryRun) {
    // 回读核验：种子 slug 全部在库 + 打印两表已发布总数
    let bad = 0;
    for (const plan of PLANS) {
      const keys = plan.rows.map((r) => String(r[plan.keyColumn]));
      const placeholders = keys.map(() => "?").join(",");
      const present = await countOf(
        c,
        `SELECT COUNT(*) AS n FROM \`${plan.table}\` WHERE \`${plan.keyColumn}\` IN (${placeholders})`,
        keys,
      );
      const published = await countOf(
        c,
        `SELECT COUNT(*) AS n FROM \`${plan.table}\` WHERE \`status\` = 'published'`,
      );
      const total = await countOf(c, `SELECT COUNT(*) AS n FROM \`${plan.table}\``);
      if (present === plan.rows.length) {
        console.log(`  ✓ ${plan.table}: 种子 ${present}/${plan.rows.length} 行就位（已发布 ${published} / 全表 ${total}）`);
      } else {
        console.error(`  ✗ ${plan.table}: 种子仅 ${present}/${plan.rows.length} 行在库`);
        bad++;
      }
    }
    await c.end();
    if (bad > 0) {
      console.error(`[backfill:events] ${bad} 项核验失败`);
      process.exitCode = 1;
    } else {
      console.log(
        `[backfill:events] done — 待写入 ${totalTodo} 行 / 实际写入 ${totalInserted} 行；幂等可重跑（重跑 = 0 行）。`,
      );
    }
  } else {
    await c.end();
    console.log(`[backfill:events] DRY-RUN — 待写入 ${totalTodo} 行（未写入任何数据）`);
  }
}

main().catch((e: unknown) => {
  console.error("[backfill:events] failed:", e);
  process.exitCode = 1;
});
