/**
 * 生产部署 schema 建立器 — 在空库上按 schema.ts 定义建表（幂等）。
 *
 * 用法：npm run migrate:prod [-- --reset]
 *   默认 = CREATE TABLE IF NOT EXISTS（四表）+ FK/INDEX，可在已有部分表的库重跑。
 *   --reset = 先 DROP 四表（FK 顺序：日志表 → user_info → auth_credential）再建，
 *             ⚠️ 清空全部数据，仅首次部署 / 结构修复时用。
 *
 * 与 scripts/migrate.ts（按 SQL 文件回放）的分工：
 *   - migrate.ts      = 回放 drizzle-kit 产出的增量 SQL（开发期演化用）；
 *   - migrate:prod    = 空库一键建表（部署用；语句直出自 schema.ts，不依赖迁移文件）。
 *
 * 设计要点：
 *   - 连接先 SET time_zone = '+08:00'（U2f 约定：datetime(3) 字面量 = 北京墙钟，
 *     DEFAULT CURRENT_TIMESTAMP(3) 亦落 CST）。
 *   - 结构 = src/lib/db/schema.ts 四表（auth_credential / user_info /
 *     user_login_log / user_logout_log），含 FK CASCADE 与索引。
 *   - user_key UNIQUE 由表内约束承载；uk_user_key / uk_auth_id 为同列重复索引
 *     （schema.ts 索引定义如此，照搬保真）。
 *   - 建完回读 information_schema 核验四表列数与列名。
 */

import mysql from "mysql2/promise";

/* ── 四表 DDL（与 schema.ts 对齐；顺序 = 被引用者先建）──────────── */

const CREATE_AUTH_CREDENTIAL = `
CREATE TABLE IF NOT EXISTS \`auth_credential\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`user_key\` varchar(255) NOT NULL,
  \`user_type\` varchar(16) NOT NULL,
  \`provider\` varchar(64),
  \`password_hash\` varchar(255),
  \`login_count\` int unsigned NOT NULL DEFAULT 0,
  \`last_login_at\` datetime(3),
  \`status\` varchar(16) NOT NULL DEFAULT 'active',
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`auth_credential_id\` PRIMARY KEY (\`id\`),
  CONSTRAINT \`auth_credential_user_key_unique\` UNIQUE (\`user_key\`)
) DEFAULT CHARACTER SET utf8mb4`;

const CREATE_USER_INFO = `
CREATE TABLE IF NOT EXISTS \`user_info\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`auth_id\` int unsigned NOT NULL,
  \`username\` varchar(128) NOT NULL,
  \`status\` varchar(16) NOT NULL DEFAULT 'active',
  \`role\` varchar(16) NOT NULL DEFAULT 'user',
  \`client_info\` varchar(512),
  \`register_ip\` varchar(45),
  \`extra\` json,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`user_info_id\` PRIMARY KEY (\`id\`)
) DEFAULT CHARACTER SET utf8mb4`;

const CREATE_LOGIN_LOG = `
CREATE TABLE IF NOT EXISTS \`user_login_log\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`user_id\` int unsigned NOT NULL,
  \`session_key\` varchar(64) NOT NULL,
  \`ip\` varchar(45),
  \`user_agent\` varchar(512),
  \`source\` varchar(16) NOT NULL DEFAULT 'web',
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`user_login_log_id\` PRIMARY KEY (\`id\`)
) DEFAULT CHARACTER SET utf8mb4`;

const CREATE_LOGOUT_LOG = `
CREATE TABLE IF NOT EXISTS \`user_logout_log\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`user_id\` int unsigned NOT NULL,
  \`session_key\` varchar(64),
  \`ip\` varchar(45),
  \`user_agent\` varchar(512),
  \`source\` varchar(16) NOT NULL DEFAULT 'web',
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`user_logout_log_id\` PRIMARY KEY (\`id\`)
) DEFAULT CHARACTER SET utf8mb4`;

/* FK — 幂等技巧：INFORMATION_STATISTICS 查存在性，不存在才 ADD */
const FK_STATEMENTS: Array<{ name: string; sql: string }> = [
  {
    name: "fk_user_info_auth",
    sql: `ALTER TABLE \`user_info\` ADD CONSTRAINT \`fk_user_info_auth\` FOREIGN KEY (\`auth_id\`) REFERENCES \`auth_credential\` (\`id\`) ON DELETE cascade ON UPDATE no action`,
  },
  {
    name: "fk_login_log_user",
    sql: `ALTER TABLE \`user_login_log\` ADD CONSTRAINT \`fk_login_log_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`user_info\` (\`id\`) ON DELETE cascade ON UPDATE no action`,
  },
  {
    name: "fk_logout_log_user",
    sql: `ALTER TABLE \`user_logout_log\` ADD CONSTRAINT \`fk_logout_log_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`user_info\` (\`id\`) ON DELETE cascade ON UPDATE no action`,
  },
];

/* 索引 — 同 FK 幂等技巧 */
const INDEX_STATEMENTS: Array<{ name: string; table: string; sql: string }> = [
  {
    name: "uk_user_key",
    table: "auth_credential",
    sql: `CREATE INDEX \`uk_user_key\` ON \`auth_credential\` (\`user_key\`)`,
  },
  {
    name: "uk_auth_id",
    table: "user_info",
    sql: `CREATE INDEX \`uk_auth_id\` ON \`user_info\` (\`auth_id\`)`,
  },
  {
    name: "idx_login_log_user_created",
    table: "user_login_log",
    sql: `CREATE INDEX \`idx_login_log_user_created\` ON \`user_login_log\` (\`user_id\`, \`created_at\`)`,
  },
  {
    name: "idx_login_log_created",
    table: "user_login_log",
    sql: `CREATE INDEX \`idx_login_log_created\` ON \`user_login_log\` (\`created_at\`)`,
  },
  {
    name: "idx_logout_log_user_created",
    table: "user_logout_log",
    sql: `CREATE INDEX \`idx_logout_log_user_created\` ON \`user_logout_log\` (\`user_id\`, \`created_at\`)`,
  },
];

/* ── 主流程 ─────────────────────────────────────────────────── */

interface InfoRow {
  TABLE_NAME: string;
  COLUMN_NAME: string;
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL not set（.env.local / runtime env？）");
  const reset = process.argv.includes("--reset");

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

  // U2f：钉住北京墙钟语义（对整条部署连接生效）
  await c.query("SET time_zone = '+08:00'");

  if (reset) {
    console.log("[migrate:prod] --reset：DROP 四表（日志表 → user_info → auth_credential）");
    for (const t of ["user_logout_log", "user_login_log", "user_info", "auth_credential"]) {
      await c.query(`DROP TABLE IF EXISTS \`${t}\``);
      console.log(`  ✓ DROP ${t}`);
    }
  }

  // 建表（被引用者先建；IF NOT EXISTS 幂等）
  const tables: Array<[string, string]> = [
    ["auth_credential", CREATE_AUTH_CREDENTIAL],
    ["user_info", CREATE_USER_INFO],
    ["user_login_log", CREATE_LOGIN_LOG],
    ["user_logout_log", CREATE_LOGOUT_LOG],
  ];
  for (const [name, ddl] of tables) {
    await c.query(ddl);
    console.log(`  ✓ CREATE TABLE IF NOT EXISTS ${name}`);
  }

  // FK（存在性检查，幂等）
  for (const fk of FK_STATEMENTS) {
    const [rows] = (await c.query(
      `SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
      [fk.sql.includes("user_info") && fk.sql.includes("auth_credential") ? "user_info"
        : fk.sql.includes("user_login_log") ? "user_login_log"
        : "user_logout_log", fk.name],
    )) as [InfoRow[], unknown];
    if (rows.length === 0) {
      await c.query(fk.sql);
      console.log(`  ✓ FK ${fk.name}`);
    } else {
      console.log(`  · FK ${fk.name}（已存在）`);
    }
  }

  // 索引（存在性检查，幂等）
  for (const idx of INDEX_STATEMENTS) {
    const [rows] = (await c.query(
      `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
      [idx.table, idx.name],
    )) as [InfoRow[], unknown];
    if (rows.length === 0) {
      await c.query(idx.sql);
      console.log(`  ✓ INDEX ${idx.name}`);
    } else {
      console.log(`  · INDEX ${idx.name}（已存在）`);
    }
  }

  // 回读核验：四表列名清单
  const expected: Record<string, number> = {
    auth_credential: 9,
    user_info: 9,
    user_login_log: 7,
    user_logout_log: 7,
  };
  const [cols] = (await c.query(
    `SELECT TABLE_NAME, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
      ORDER BY TABLE_NAME, ORDINAL_POSITION`,
  )) as [InfoRow[], unknown];
  const byTable = new Map<string, string[]>();
  for (const r of cols) {
    if (!byTable.has(r.TABLE_NAME)) byTable.set(r.TABLE_NAME, []);
    byTable.get(r.TABLE_NAME)!.push(r.COLUMN_NAME);
  }
  let bad = 0;
  for (const [t, n] of Object.entries(expected)) {
    const have = byTable.get(t);
    if (!have || have.length !== n) {
      console.error(`  ✗ ${t}: 期望 ${n} 列，实得 ${have?.length ?? 0}`);
      bad++;
    } else {
      console.log(`  ✓ ${t}: ${n} 列（${have.join(", ")}）`);
    }
  }

  await c.end();
  if (bad > 0) {
    console.error(`[migrate:prod] ${bad} 表核验失败`);
    process.exitCode = 1;
  } else {
    console.log("[migrate:prod] done — 四表就绪。");
  }
}

main().catch((e: unknown) => {
  console.error("[migrate:prod] failed:", e);
  process.exitCode = 1;
});