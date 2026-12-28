/**
 * 后台系统（Admin）schema 迁移 — 2026-12-28-admin 部署包（scripts/deploy/2026-12-28-admin/）。
 *
 *   对应 drizzle 迁移：src/lib/db/migrations/0006_admin.sql（一次性、非幂等）。
 *   本脚本为生产执行的幂等等价物：建 6 张后台表 + 索引/外键，
 *   全部走 information_schema 存在性检查，已存在则跳过。
 *
 * 用法（生产机，仓库根目录）：
 *   npm run migrate:admin -- --dry-run   # 预览将执行的 DDL，不写库
 *   npm run migrate:admin               # 执行 DDL（6 表）
 *   npm run backfill:admin              # 随后写入默认用户组与权限（只补缺不覆盖）
 *
 * 设计：
 *   - 连接先 SET time_zone = '+08:00'（U2f 约定：datetime(3) = 北京墙钟）；
 *   - 全部 DDL 按依赖顺序建表（admin_user → admin_group → member/permission → revision → audit_log）；
 *   - 与 0006_admin.sql 逐字对齐（DEFAULT CHARACTER SET utf8mb4），可重复执行；
 *   - 仅新增后台表，对线上既有用户 / 活动 / 新闻数据零影响；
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

/* ── 表 DDL（与 0006_admin.sql / schema.ts 对齐；顺序 = 依赖顺序）────── */

const TABLES: Array<{ name: string; sql: string }> = [
  {
    name: "admin_user",
    sql: `CREATE TABLE IF NOT EXISTS \`admin_user\` (
  \`user_id\` int unsigned NOT NULL,
  \`title\` varchar(64) NOT NULL DEFAULT '',
  \`status\` varchar(16) NOT NULL DEFAULT 'active',
  \`granted_by\` int unsigned DEFAULT NULL,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`admin_user_pk\` PRIMARY KEY(\`user_id\`),
  CONSTRAINT \`fk_admin_user_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`user_info\`(\`id\`) ON DELETE CASCADE,
  KEY \`idx_admin_user_status\` (\`status\`)
) DEFAULT CHARACTER SET utf8mb4`,
  },
  {
    name: "admin_group",
    sql: `CREATE TABLE IF NOT EXISTS \`admin_group\` (
  \`id\` int unsigned NOT NULL AUTO_INCREMENT,
  \`name\` varchar(64) NOT NULL,
  \`description\` varchar(255) NOT NULL DEFAULT '',
  \`is_system\` tinyint unsigned NOT NULL DEFAULT 0,
  \`created_by\` int unsigned DEFAULT NULL,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`admin_group_pk\` PRIMARY KEY(\`id\`),
  CONSTRAINT \`uk_admin_group_name\` UNIQUE(\`name\`)
) DEFAULT CHARACTER SET utf8mb4`,
  },
  {
    name: "admin_group_member",
    sql: `CREATE TABLE IF NOT EXISTS \`admin_group_member\` (
  \`group_id\` int unsigned NOT NULL,
  \`user_id\` int unsigned NOT NULL,
  \`added_by\` int unsigned DEFAULT NULL,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`admin_group_member_pk\` PRIMARY KEY(\`group_id\`,\`user_id\`),
  KEY \`idx_agm_user\` (\`user_id\`),
  CONSTRAINT \`fk_agm_group\` FOREIGN KEY (\`group_id\`) REFERENCES \`admin_group\`(\`id\`) ON DELETE CASCADE,
  CONSTRAINT \`fk_agm_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`admin_user\`(\`user_id\`) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4`,
  },
  {
    name: "admin_group_permission",
    sql: `CREATE TABLE IF NOT EXISTS \`admin_group_permission\` (
  \`group_id\` int unsigned NOT NULL,
  \`permission\` varchar(64) NOT NULL,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`admin_group_permission_pk\` PRIMARY KEY(\`group_id\`,\`permission\`),
  CONSTRAINT \`fk_agp_group\` FOREIGN KEY (\`group_id\`) REFERENCES \`admin_group\`(\`id\`) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4`,
  },
  {
    name: "admin_revision",
    sql: `CREATE TABLE IF NOT EXISTS \`admin_revision\` (
  \`id\` int unsigned NOT NULL AUTO_INCREMENT,
  \`target_type\` varchar(24) NOT NULL,
  \`target_id\` int unsigned NOT NULL,
  \`action\` varchar(16) NOT NULL DEFAULT 'update',
  \`payload\` json NOT NULL,
  \`base_updated_at\` datetime(3) DEFAULT NULL,
  \`status\` varchar(16) NOT NULL DEFAULT 'pending',
  \`submitted_by\` int unsigned NOT NULL,
  \`submitted_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`reviewed_by\` int unsigned DEFAULT NULL,
  \`reviewed_at\` datetime(3) DEFAULT NULL,
  \`review_note\` varchar(500) NOT NULL DEFAULT '',
  \`applied_at\` datetime(3) DEFAULT NULL,
  CONSTRAINT \`admin_revision_pk\` PRIMARY KEY(\`id\`),
  KEY \`idx_revision_queue\` (\`status\`,\`target_type\`,\`submitted_at\`),
  KEY \`idx_revision_target\` (\`target_type\`,\`target_id\`,\`status\`)
) DEFAULT CHARACTER SET utf8mb4`,
  },
  {
    name: "admin_audit_log",
    sql: `CREATE TABLE IF NOT EXISTS \`admin_audit_log\` (
  \`id\` bigint unsigned NOT NULL AUTO_INCREMENT,
  \`actor_id\` int unsigned NOT NULL,
  \`action\` varchar(48) NOT NULL,
  \`target_type\` varchar(24) NOT NULL DEFAULT '',
  \`target_id\` int unsigned DEFAULT NULL,
  \`summary\` varchar(255) NOT NULL DEFAULT '',
  \`detail\` json DEFAULT NULL,
  \`ip\` varchar(45) DEFAULT NULL,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`admin_audit_log_pk\` PRIMARY KEY(\`id\`),
  KEY \`idx_audit_actor\` (\`actor_id\`,\`created_at\`),
  KEY \`idx_audit_target\` (\`target_type\`,\`target_id\`)
) DEFAULT CHARACTER SET utf8mb4`,
  },
];

/** 期望最终列名清单（与 schema.ts / 0006_admin.sql 一致） */
const EXPECTED_COLUMNS: Record<string, string> = {
  admin_user: "user_id,title,status,granted_by,created_at,updated_at",
  admin_group: "id,name,description,is_system,created_by,created_at,updated_at",
  admin_group_member: "group_id,user_id,added_by,created_at",
  admin_group_permission: "group_id,permission,created_at",
  admin_revision:
    "id,target_type,target_id,action,payload,base_updated_at,status,submitted_by,submitted_at,reviewed_by,reviewed_at,review_note,applied_at",
  admin_audit_log:
    "id,actor_id,action,target_type,target_id,summary,detail,ip,created_at",
};

/** 期望索引 / 唯一键（建表内联，核验时用 information_schema.STATISTICS） */
const EXPECTED_KEYS: Array<{ table: string; name: string }> = [
  { table: "admin_user", name: "PRIMARY" },
  { table: "admin_user", name: "idx_admin_user_status" },
  { table: "admin_group", name: "PRIMARY" },
  { table: "admin_group", name: "uk_admin_group_name" },
  { table: "admin_group_member", name: "PRIMARY" },
  { table: "admin_group_member", name: "idx_agm_user" },
  { table: "admin_group_permission", name: "PRIMARY" },
  { table: "admin_revision", name: "PRIMARY" },
  { table: "admin_revision", name: "idx_revision_queue" },
  { table: "admin_revision", name: "idx_revision_target" },
  { table: "admin_audit_log", name: "PRIMARY" },
  { table: "admin_audit_log", name: "idx_audit_actor" },
  { table: "admin_audit_log", name: "idx_audit_target" },
];

/** 期望外键（information_schema.TABLE_CONSTRAINTS） */
const EXPECTED_FKS = [
  "fk_admin_user_user",
  "fk_agm_group",
  "fk_agm_user",
  "fk_agp_group",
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
    `[migrate:admin] target = ${u.pathname.slice(1)} · mode = ${dryRun ? "DRY-RUN（只读）" : "APPLY"}`,
  );

  // 前置检查：admin_user 有 FK → user_info.id，须已就位
  const [userTable] = (await c.query(
    `SELECT TABLE_NAME AS k FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_info'`,
  )) as [InfoRow[], unknown];
  if (userTable.length === 0) {
    await c.end();
    throw new Error("user_info 表不存在 — 请确认已连接到正确的站点数据库");
  }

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

  if (!dryRun) {
    const names = Object.keys(EXPECTED_COLUMNS);
    const placeholders = names.map(() => "?").join(",");
    const [cols] = (await c.query(
      `SELECT TABLE_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY ORDINAL_POSITION) AS cs
         FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${placeholders})
        GROUP BY TABLE_NAME`,
      names,
    )) as [InfoRow[], unknown];
    const byTable = new Map<string, string>();
    for (const r of cols) byTable.set(String(r.TABLE_NAME), String(r.cs));

    const [fks] = (await c.query(
      `SELECT CONSTRAINT_NAME AS k FROM information_schema.TABLE_CONSTRAINTS
        WHERE TABLE_SCHEMA = DATABASE() AND CONSTRAINT_TYPE = 'FOREIGN KEY'`,
    )) as [InfoRow[], unknown];
    const fkSet = new Set(fks.map((r) => String(r.k)));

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
        console.log(`  ✓ KEY ${k.table}.${k.name}`);
      } else {
        console.error(`  ✗ 缺少 KEY ${k.table}.${k.name}`);
        bad++;
      }
    }
    for (const fk of EXPECTED_FKS) {
      if (fkSet.has(fk)) console.log(`  ✓ FK ${fk}`);
      else {
        console.error(`  ✗ 缺少 FK ${fk}`);
        bad++;
      }
    }
    await c.end();
    if (bad > 0) {
      console.error(`[migrate:admin] ${bad} 项核验失败`);
      process.exitCode = 1;
    } else {
      console.log(
        `[migrate:admin] done — 待执行 ${todo} 项 / 跳过 ${skipped} 项。下一步：npm run backfill:admin`,
      );
    }
  } else {
    await c.end();
    console.log(
      `[migrate:admin] DRY-RUN — 待执行 ${todo} 项 / 跳过 ${skipped} 项（未写入任何数据）`,
    );
  }
}

main().catch((e: unknown) => {
  console.error("[migrate:admin] failed:", e);
  process.exitCode = 1;
});
