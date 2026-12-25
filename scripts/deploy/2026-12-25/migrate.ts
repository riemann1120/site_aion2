/**
 * 论坛改版 schema 迁移 — 2026-12-25 部署包（scripts/deploy/2026-12-25/）。
 *
 *   对应 drizzle 迁移：src/lib/db/migrations/0004_forum.sql（一次性、非幂等）。
 *   本脚本为生产执行的幂等等价物：逐项查 information_schema，已存在则跳过。
 *
 * 用法（生产机，仓库根目录）：
 *   npm run migrate:forum -- --dry-run   # 预览将执行的 DDL，不写库
 *   npm run migrate:forum               # 执行 DDL（列 / 索引 / FK）
 *   npm run backfill:forum              # 随后执行数据回填（含 floor 唯一索引收尾）
 *
 * 设计：
 *   - 连接先 SET time_zone = '+08:00'（U2f 约定：datetime(3) = 北京墙钟）。
 *   - 全部 DDL 走存在性检查 → 可重复执行（补差量不报错）。
 *   - 注意：uk_comment_post_floor 唯一索引**不在此脚本**创建——
 *     旧评论 floor 默认 0 会撞唯一键；由 backfill.ts 分配完楼层号后收尾创建。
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

interface DdlStep {
  kind: "COLUMN" | "INDEX" | "FK";
  table: string;
  name: string;
  sql: string;
}

/* ── DDL 清单（顺序 = 依赖顺序；与 schema.ts / 0004_forum.sql 对齐）────── */

const STEPS: DdlStep[] = [
  {
    kind: "COLUMN",
    table: "vblog_post",
    name: "title",
    sql: "ALTER TABLE `vblog_post` ADD COLUMN `title` varchar(120) NOT NULL DEFAULT '' AFTER `user_id`",
  },
  {
    kind: "COLUMN",
    table: "vblog_post",
    name: "category",
    sql: "ALTER TABLE `vblog_post` ADD COLUMN `category` varchar(24) NOT NULL DEFAULT 'general' AFTER `title`",
  },
  {
    kind: "COLUMN",
    table: "vblog_post",
    name: "last_reply_at",
    sql: "ALTER TABLE `vblog_post` ADD COLUMN `last_reply_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `image_count`",
  },
  {
    kind: "COLUMN",
    table: "vblog_post",
    name: "last_reply_user_id",
    sql: "ALTER TABLE `vblog_post` ADD COLUMN `last_reply_user_id` int unsigned NULL AFTER `last_reply_at`",
  },
  {
    kind: "COLUMN",
    table: "vblog_post",
    name: "is_pinned",
    sql: "ALTER TABLE `vblog_post` ADD COLUMN `is_pinned` tinyint unsigned NOT NULL DEFAULT 0 AFTER `last_reply_user_id`",
  },
  {
    kind: "COLUMN",
    table: "vblog_post",
    name: "is_locked",
    sql: "ALTER TABLE `vblog_post` ADD COLUMN `is_locked` tinyint unsigned NOT NULL DEFAULT 0 AFTER `is_pinned`",
  },
  {
    kind: "INDEX",
    table: "vblog_post",
    name: "idx_post_list",
    sql: "ALTER TABLE `vblog_post` ADD INDEX `idx_post_list` (`is_pinned`, `last_reply_at`)",
  },
  {
    kind: "INDEX",
    table: "vblog_post",
    name: "idx_post_category",
    sql: "ALTER TABLE `vblog_post` ADD INDEX `idx_post_category` (`category`, `last_reply_at`)",
  },
  {
    kind: "INDEX",
    table: "vblog_post",
    name: "idx_post_last_reply_user",
    sql: "ALTER TABLE `vblog_post` ADD INDEX `idx_post_last_reply_user` (`last_reply_user_id`)",
  },
  {
    kind: "FK",
    table: "vblog_post",
    name: "fk_post_last_reply_user",
    sql: "ALTER TABLE `vblog_post` ADD CONSTRAINT `fk_post_last_reply_user` FOREIGN KEY (`last_reply_user_id`) REFERENCES `user_info` (`id`) ON DELETE SET NULL",
  },
  {
    kind: "COLUMN",
    table: "vblog_comment",
    name: "floor",
    sql: "ALTER TABLE `vblog_comment` ADD COLUMN `floor` int unsigned NOT NULL DEFAULT 0 AFTER `post_id`",
  },
];

/** 期望最终列名清单（与 schema.ts 一致；含 uk_comment_post_floor 由 backfill 收尾） */
const EXPECTED_COLUMNS: Record<string, string> = {
  vblog_post:
    "id,user_id,title,category,content,visibility,repost_of_id,repost_count,comment_count,like_count,image_count,last_reply_at,last_reply_user_id,is_pinned,is_locked,deleted_at,created_at,updated_at",
  vblog_comment:
    "id,post_id,floor,user_id,content,reply_to_id,like_count,deleted_at,created_at",
};

/** 本脚本应负责的索引 / FK（uk_comment_post_floor 归 backfill.ts） */
const EXPECTED_KEYS: Array<{ table: string; name: string; kind: "INDEX" | "FK" }> = [
  { table: "vblog_post", name: "idx_post_list", kind: "INDEX" },
  { table: "vblog_post", name: "idx_post_category", kind: "INDEX" },
  { table: "vblog_post", name: "idx_post_last_reply_user", kind: "INDEX" },
  { table: "vblog_post", name: "fk_post_last_reply_user", kind: "FK" },
];

async function exists(
  c: mysql.Connection,
  kind: DdlStep["kind"],
  table: string,
  name: string,
): Promise<boolean> {
  const sql =
    kind === "COLUMN"
      ? `SELECT COLUMN_NAME AS k FROM information_schema.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`
      : kind === "FK"
        ? `SELECT CONSTRAINT_NAME AS k FROM information_schema.TABLE_CONSTRAINTS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`
        : `SELECT INDEX_NAME AS k FROM information_schema.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`;
  const [rows] = (await c.query(sql, [table, name])) as [InfoRow[], unknown];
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
    `[migrate:forum] target = ${u.pathname.slice(1)} · mode = ${dryRun ? "DRY-RUN（只读）" : "APPLY"}`,
  );

  // 前置检查：vblog_post / vblog_comment / user_info 须在
  const [base] = (await c.query(
    `SELECT COUNT(*) AS n FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME IN ('vblog_post', 'vblog_comment', 'user_info')`,
  )) as [InfoRow[], unknown];
  if (Number(base[0]?.n ?? 0) < 3) {
    await c.end();
    throw new Error(
      "前置表缺失（vblog_post / vblog_comment / user_info）— 先跑 scripts/migrate-prod.ts 与 scripts/deploy/2026-12-10/migrate.ts",
    );
  }

  let todo = 0;
  let skipped = 0;
  for (const step of STEPS) {
    if (await exists(c, step.kind, step.table, step.name)) {
      skipped++;
      console.log(`  · ${step.kind} ${step.table}.${step.name}（已存在，跳过）`);
      continue;
    }
    todo++;
    console.log(`  ${dryRun ? "[dry]" : "  "} ${step.kind} ${step.table}.${step.name}`);
    console.log(`       ${step.sql}`);
    if (!dryRun) await c.query(step.sql);
  }

  // 回读核验（DRY-RUN 下按「当前 + 待执行」推算，APPLY 下按库实况核验）
  if (!dryRun) {
    const [cols] = (await c.query(
      `SELECT TABLE_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY ORDINAL_POSITION) AS cs
         FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('vblog_post', 'vblog_comment')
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
      if (await exists(c, k.kind, k.table, k.name)) {
        console.log(`  ✓ ${k.kind} ${k.table}.${k.name}`);
      } else {
        console.error(`  ✗ 缺少 ${k.kind} ${k.table}.${k.name}`);
        bad++;
      }
    }
    await c.end();
    if (bad > 0) {
      console.error(`[migrate:forum] ${bad} 项核验失败`);
      process.exitCode = 1;
    } else {
      console.log(`[migrate:forum] done — 待执行 ${todo} 项 / 跳过 ${skipped} 项。下一步：npm run backfill:forum`);
    }
  } else {
    await c.end();
    console.log(`[migrate:forum] DRY-RUN — 待执行 ${todo} 项 / 跳过 ${skipped} 项（未写入任何数据）`);
  }
}

main().catch((e: unknown) => {
  console.error("[migrate:forum] failed:", e);
  process.exitCode = 1;
});
