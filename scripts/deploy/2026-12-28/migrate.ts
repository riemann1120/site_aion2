/**
 * 活动系统 schema 迁移 — 2026-12-28 部署包（scripts/deploy/2026-12-28/）。
 *
 *   对应 drizzle 迁移：src/lib/db/migrations/0005_events.sql（一次性、非幂等）。
 *   本脚本为生产执行的幂等等价物：建 event_activity / event_news 两表 + 4 个索引，
 *   全部走 information_schema 存在性检查，已存在则跳过。
 *
 * 用法（生产机，仓库根目录）：
 *   npm run migrate:events -- --dry-run   # 预览将执行的 DDL，不写库
 *   npm run migrate:events               # 执行 DDL（表 / 索引）
 *   npm run backfill:events              # 随后写入初始内容种子（只补缺不覆盖）
 *
 * 设计：
 *   - 连接先 SET time_zone = '+08:00'（U2f 约定：datetime(3) = 北京墙钟）。
 *   - 全部 DDL 走存在性检查 → 可重复执行（补差量不报错）。
 *   - 两表无 FK、无旧表改动；仅新增，对线上既有数据零影响。
 *   - 无密钥字面量（密码经 DATABASE_URL env）；幂等可重跑。
 */

import mysql from "mysql2/promise";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

type InfoRow = Record<string, string | number | null>;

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

/* ── 表 DDL（与 0005_events.sql / schema.ts 逐字对齐；顺序 = 依赖顺序）────── */

const TABLES: Array<{ name: string; sql: string }> = [
  {
    name: "event_activity",
    sql: `CREATE TABLE IF NOT EXISTS \`event_activity\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`slug\` varchar(80) NOT NULL,
  \`title\` varchar(120) NOT NULL,
  \`kicker\` varchar(80) NOT NULL DEFAULT '',
  \`category\` varchar(24) NOT NULL DEFAULT 'creative',
  \`summary\` varchar(500) NOT NULL DEFAULT '',
  \`description\` text,
  \`reward\` varchar(255) NOT NULL DEFAULT '',
  \`status\` varchar(16) NOT NULL DEFAULT 'draft',
  \`is_featured\` tinyint unsigned NOT NULL DEFAULT 0,
  \`sort_order\` int NOT NULL DEFAULT 0,
  \`start_at\` datetime(3) NOT NULL,
  \`end_at\` datetime(3) NOT NULL,
  \`cover_image\` varchar(512) NOT NULL DEFAULT '',
  \`cover_alt\` varchar(160) NOT NULL DEFAULT '',
  \`cta_label\` varchar(32) NOT NULL DEFAULT '',
  \`cta_href\` varchar(512) NOT NULL DEFAULT '',
  \`secondary_label\` varchar(32) NOT NULL DEFAULT '',
  \`secondary_href\` varchar(512) NOT NULL DEFAULT '',
  \`submission_count\` int unsigned NOT NULL DEFAULT 0,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`event_activity_id\` PRIMARY KEY(\`id\`),
  CONSTRAINT \`uk_activity_slug\` UNIQUE(\`slug\`)
) DEFAULT CHARACTER SET utf8mb4`,
  },
  {
    name: "event_news",
    sql: `CREATE TABLE IF NOT EXISTS \`event_news\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`slug\` varchar(120) NOT NULL,
  \`title\` varchar(160) NOT NULL,
  \`category\` varchar(24) NOT NULL DEFAULT 'announcement',
  \`excerpt\` varchar(400) NOT NULL DEFAULT '',
  \`content\` text,
  \`cover_image\` varchar(512) NOT NULL DEFAULT '',
  \`cover_alt\` varchar(160) NOT NULL DEFAULT '',
  \`source\` varchar(64) NOT NULL DEFAULT '',
  \`source_url\` varchar(512) NOT NULL DEFAULT '',
  \`is_pinned\` tinyint unsigned NOT NULL DEFAULT 0,
  \`status\` varchar(16) NOT NULL DEFAULT 'draft',
  \`published_at\` datetime(3) NOT NULL,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`event_news_id\` PRIMARY KEY(\`id\`),
  CONSTRAINT \`uk_news_slug\` UNIQUE(\`slug\`)
) DEFAULT CHARACTER SET utf8mb4`,
  },
];

/** 索引 / 唯一键（uk_* 为表内 UNIQUE 约束，建表时一并生效；其余 4 个独立创建） */
const INDEXES: Array<{ table: string; name: string; unique?: boolean; sql: string }> = [
  {
    table: "event_activity",
    name: "idx_activity_list",
    sql: "CREATE INDEX `idx_activity_list` ON `event_activity` (`status`,`is_featured`,`sort_order`)",
  },
  {
    table: "event_activity",
    name: "idx_activity_window",
    sql: "CREATE INDEX `idx_activity_window` ON `event_activity` (`status`,`start_at`,`end_at`)",
  },
  {
    table: "event_news",
    name: "idx_news_list",
    sql: "CREATE INDEX `idx_news_list` ON `event_news` (`status`,`is_pinned`,`published_at`)",
  },
  {
    table: "event_news",
    name: "idx_news_category",
    sql: "CREATE INDEX `idx_news_category` ON `event_news` (`status`,`category`,`published_at`)",
  },
];

/** 期望最终列名清单（与 schema.ts / 0005_events.sql 一致） */
const EXPECTED_COLUMNS: Record<string, string> = {
  event_activity:
    "id,slug,title,kicker,category,summary,description,reward,status,is_featured,sort_order,start_at,end_at,cover_image,cover_alt,cta_label,cta_href,secondary_label,secondary_href,submission_count,created_at,updated_at",
  event_news:
    "id,slug,title,category,excerpt,content,cover_image,cover_alt,source,source_url,is_pinned,status,published_at,created_at,updated_at",
};

/** 期望索引 / 唯一键（建表内联的 uk_* 也一并核验） */
const EXPECTED_KEYS: Array<{ table: string; name: string }> = [
  { table: "event_activity", name: "uk_activity_slug" },
  { table: "event_activity", name: "idx_activity_list" },
  { table: "event_activity", name: "idx_activity_window" },
  { table: "event_news", name: "uk_news_slug" },
  { table: "event_news", name: "idx_news_list" },
  { table: "event_news", name: "idx_news_category" },
];

async function tableExists(c: mysql.Connection, table: string): Promise<boolean> {
  const [rows] = (await c.query(
    `SELECT TABLE_NAME AS k FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [table],
  )) as [InfoRow[], unknown];
  return rows.length > 0;
}

async function indexExists(
  c: mysql.Connection,
  table: string,
  name: string,
): Promise<boolean> {
  const [rows] = (await c.query(
    `SELECT INDEX_NAME AS k FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [table, name],
  )) as [InfoRow[], unknown];
  return rows.length > 0;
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
    `[migrate:events] target = ${u.pathname.slice(1)} · mode = ${dryRun ? "DRY-RUN（只读）" : "APPLY"}`,
  );

  let todo = 0;
  let skipped = 0;
  for (const t of TABLES) {
    if (await tableExists(c, t.name)) {
      skipped++;
      console.log(`  · TABLE ${t.name}（已存在，跳过）`);
      continue;
    }
    todo++;
    console.log(`  ${dryRun ? "[dry]" : "  "} TABLE ${t.name}`);
    if (!dryRun) await c.query(t.sql);
  }
  for (const idx of INDEXES) {
    if (await indexExists(c, idx.table, idx.name)) {
      skipped++;
      console.log(`  · INDEX ${idx.table}.${idx.name}（已存在，跳过）`);
      continue;
    }
    todo++;
    console.log(`  ${dryRun ? "[dry]" : "  "} INDEX ${idx.table}.${idx.name}`);
    console.log(`       ${idx.sql}`);
    if (!dryRun) await c.query(idx.sql);
  }

  if (!dryRun) {
    // 回读核验：列名清单 + 索引
    const [cols] = (await c.query(
      `SELECT TABLE_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY ORDINAL_POSITION) AS cs
         FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('event_activity', 'event_news')
        GROUP BY TABLE_NAME`,
    )) as [InfoRow[], unknown];
    const byTable = new Map<string, string>();
    for (const r of cols) byTable.set(String(r.TABLE_NAME), String(r.cs));

    let bad = 0;
    for (const [t, expect] of Object.entries(EXPECTED_COLUMNS)) {
      if (byTable.get(t) === expect) {
        console.log(`  ✓ ${t}: ${expect.split(",").length} 列`);
      } else {
        console.error(`  ✗ ${t}: 期望 [${expect}]，实得 [${byTable.get(t) ?? "（缺表）"}]`);
        bad++;
      }
    }
    for (const k of EXPECTED_KEYS) {
      if (await indexExists(c, k.table, k.name)) {
        console.log(`  ✓ INDEX ${k.table}.${k.name}`);
      } else {
        console.error(`  ✗ 缺少 INDEX ${k.table}.${k.name}`);
        bad++;
      }
    }
    await c.end();
    if (bad > 0) {
      console.error(`[migrate:events] ${bad} 项核验失败`);
      process.exitCode = 1;
    } else {
      console.log(
        `[migrate:events] done — 待执行 ${todo} 项 / 跳过 ${skipped} 项。下一步：npm run backfill:events`,
      );
    }
  } else {
    await c.end();
    console.log(
      `[migrate:events] DRY-RUN — 待执行 ${todo} 项 / 跳过 ${skipped} 项（未写入任何数据）`,
    );
  }
}

main().catch((e: unknown) => {
  console.error("[migrate:events] failed:", e);
  process.exitCode = 1;
});
