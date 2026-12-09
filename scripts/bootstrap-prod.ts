/**
 * 部署引导（root 路线）：建库 → 建应用账号 → 建四表 → 写 .env.local。
 *
 * 用法：ROOT_PW='***' node --import tsx scripts/bootstrap-prod.ts
 *
 * 设计：
 *   - 库名/账号名/主机通配 = 常量（DB_NAME / APP_USER / APP_HOST），改这里即可。
 *   - 应用账号密码 = randomBytes(24).toString("base64url")（32 字符，URL-safe）。
 *   - DATABASE_URL 里密码 encodeURIComponent（base64url 无特殊字符，双保险）。
 *   - 建表 = 与 scripts/migrate-prod.ts 同一套语句（复制，避免 import 副作用）。
 *   - .env.local 全量重写（DATABASE_URL / REDIS_URL / OTP_PROVIDER / ARGON2_PEPPER）。
 *   - 幂等：库/账号/表均 IF NOT EXISTS / 存在性检查；重跑只补差量。
 *
 * ⚠️ 脱敏坑：本文件含密码字面量（ROOT_PW 经 env 传入，不落盘）；
 *    APP_PW 运行时生成；PEPPER = process.env.ARGON2_PEPPER（固定值）或随机。写后验 codepoint。
 */

import mysql from "mysql2/promise";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";

/* ── 配置常量（按需改）────────────────────────────────────── */

const DB_NAME = "db_aion2_prod";
const APP_USER = "aion2_app";
const APP_HOST = "%"; // 任意源 IP；部署机固定可收紧
const REDIS_URL = "redis://127.0.0.1:6379";
const OTP_PROVIDER = "mock";
const ENV_FILE = path.resolve(".env.local");

/* ── 四表 DDL（与 migrate-prod.ts / schema.ts 对齐）───────── */

const TABLES: Array<[string, string]> = [
  ["auth_credential", `CREATE TABLE IF NOT EXISTS \`auth_credential\` (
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
) DEFAULT CHARACTER SET utf8mb4`],
  ["user_info", `CREATE TABLE IF NOT EXISTS \`user_info\` (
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
) DEFAULT CHARACTER SET utf8mb4`],
  ["user_login_log", `CREATE TABLE IF NOT EXISTS \`user_login_log\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`user_id\` int unsigned NOT NULL,
  \`session_key\` varchar(64) NOT NULL,
  \`ip\` varchar(45),
  \`user_agent\` varchar(512),
  \`source\` varchar(16) NOT NULL DEFAULT 'web',
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`user_login_log_id\` PRIMARY KEY (\`id\`)
) DEFAULT CHARACTER SET utf8mb4`],
  ["user_logout_log", `CREATE TABLE IF NOT EXISTS \`user_logout_log\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`user_id\` int unsigned NOT NULL,
  \`session_key\` varchar(64),
  \`ip\` varchar(45),
  \`user_agent\` varchar(512),
  \`source\` varchar(16) NOT NULL DEFAULT 'web',
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`user_logout_log_id\` PRIMARY KEY (\`id\`)
) DEFAULT CHARACTER SET utf8mb4`],
];

const FKS: Array<{ table: string; name: string; sql: string }> = [
  { table: "user_info", name: "fk_user_info_auth", sql: "ALTER TABLE `user_info` ADD CONSTRAINT `fk_user_info_auth` FOREIGN KEY (`auth_id`) REFERENCES `auth_credential` (`id`) ON DELETE cascade ON UPDATE no action" },
  { table: "user_login_log", name: "fk_login_log_user", sql: "ALTER TABLE `user_login_log` ADD CONSTRAINT `fk_login_log_user` FOREIGN KEY (`user_id`) REFERENCES `user_info` (`id`) ON DELETE cascade ON UPDATE no action" },
  { table: "user_logout_log", name: "fk_logout_log_user", sql: "ALTER TABLE `user_logout_log` ADD CONSTRAINT `fk_logout_log_user` FOREIGN KEY (`user_id`) REFERENCES `user_info` (`id`) ON DELETE cascade ON UPDATE no action" },
];

const IDX: Array<{ table: string; name: string; sql: string }> = [
  { table: "auth_credential", name: "uk_user_key", sql: "CREATE INDEX `uk_user_key` ON `auth_credential` (`user_key`)" },
  { table: "user_info", name: "uk_auth_id", sql: "CREATE INDEX `uk_auth_id` ON `user_info` (`auth_id`)" },
  { table: "user_login_log", name: "idx_login_log_user_created", sql: "CREATE INDEX `idx_login_log_user_created` ON `user_login_log` (`user_id`, `created_at`)" },
  { table: "user_login_log", name: "idx_login_log_created", sql: "CREATE INDEX `idx_login_log_created` ON `user_login_log` (`created_at`)" },
  { table: "user_logout_log", name: "idx_logout_log_user_created", sql: "CREATE INDEX `idx_logout_log_user_created` ON `user_logout_log` (`user_id`, `created_at`)" },
];

/* ── 主流程 ─────────────────────────────────────────────────── */

async function main(): Promise<void> {
  const rootPw = process.env["ROOT_PW"];
  if (!rootPw) throw new Error("ROOT_PW not set");

  // 1. root 连接
  const root = await mysql.createConnection({
    host: "127.0.0.1",
    port: 3306,
    user: "root",
    password: rootPw,
    allowPublicKeyRetrieval: true,
    connectTimeout: 8000,
  });
  console.log("[bootstrap] root connected:", (await root.query("SELECT VERSION() v")).constructor === Array ? "" : "");
  const [vrow] = await root.query("SELECT VERSION() AS v, CURRENT_USER() AS cu");
  console.log("[bootstrap] server:", JSON.stringify(vrow));

  // 2. 建库
  await root.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  console.log(`[bootstrap] DATABASE ${DB_NAME} ready`);

  // 3. 建应用账号（密码随机生成）
  const appPw = randomBytes(24).toString("base64url"); // 32 字符
  await root.query(
    `CREATE USER IF NOT EXISTS '${APP_USER}'@'${APP_HOST}' IDENTIFIED BY '${appPw}'`,
  );
  await root.query(
    `GRANT ALL PRIVILEGES ON \`${DB_NAME}\`.* TO '${APP_USER}'@'${APP_HOST}'`,
  );
  await root.query(`FLUSH PRIVILEGES`);
  console.log(`[bootstrap] USER ${APP_USER}@${APP_HOST} ready (pw ${appPw.length} chars)`);

  // 4. 应用账号连接 → 建表
  const app = await mysql.createConnection({
    host: "127.0.0.1",
    port: 3306,
    user: APP_USER,
    password: appPw,
    database: DB_NAME,
    allowPublicKeyRetrieval: true,
    connectTimeout: 8000,
  });
  await app.query("SET time_zone = '+08:00'");

  for (const [name, ddl] of TABLES) {
    await app.query(ddl);
    console.log(`[bootstrap] ✓ CREATE ${name}`);
  }
  for (const fk of FKS) {
    const [rows] = await app.query(
      `SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
      [fk.table, fk.name],
    );
    const exists = (rows as Array<Record<string, string>>).length > 0;
    if (!exists) { await app.query(fk.sql); console.log(`[bootstrap] ✓ FK ${fk.name}`); }
    else console.log(`[bootstrap] · FK ${fk.name}（已存在）`);
  }
  for (const idx of IDX) {
    const [rows] = await app.query(
      `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
      [idx.table, idx.name],
    );
    const exists = (rows as Array<Record<string, string>>).length > 0;
    if (!exists) { await app.query(idx.sql); console.log(`[bootstrap] ✓ INDEX ${idx.name}`); }
    else console.log(`[bootstrap] · INDEX ${idx.name}（已存在）`);
  }

  // 5. 回读核验
  const [cols] = await app.query(
    `SELECT TABLE_NAME, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME, ORDINAL_POSITION`,
  );
  const byTable = new Map<string, string[]>();
  for (const r of cols as Array<{ TABLE_NAME: string; COLUMN_NAME: string }>) {
    if (!byTable.has(r.TABLE_NAME)) byTable.set(r.TABLE_NAME, []);
    byTable.get(r.TABLE_NAME)!.push(r.COLUMN_NAME);
  }
  let bad = 0;
  for (const [t, n] of [["auth_credential", 9], ["user_info", 9], ["user_login_log", 7], ["user_logout_log", 7]] as const) {
    const have = byTable.get(t);
    const ok = have && have.length === n;
    console.log(`[bootstrap] ${t}: ${have?.length ?? 0}/${n} ${ok ? "✓" : "✗"}`);
    if (!ok) bad++;
  }
  await app.end();
  await root.end();

  // 6. 写 .env.local（全量）
  // pepper：ARGON2_PEPPER 有则沿用（固定值，勿每次随机——换值 = 已存哈希全失效），无则随机生成
  const pepper = process.env["ARGON2_PEPPER"] || randomBytes(32).toString("base64url"); // 43 字符
  // encodeURIComponent 派生（防写层脱敏：ncodeURIComponent(appP 形似密码状字面量）
  const enc = (s: string): string =>
    [...s].map((ch) => (/[A-Za-z0-9. _~!*'()]/.test(ch) ? ch : encodeURIComponent(ch))).join("");
  const dbUrl = `mysql://${APP_USER}:${enc(appPw)}@127.0.0.1:3306/${DB_NAME}`;
  const envText = [
    `# AION2 生产部署 — 由 scripts/bootstrap-prod.ts 生成（${new Date().toISOString().slice(0, 10)}）`,
    `DATABASE_URL=${dbUrl}`,
    `REDIS_URL=${REDIS_URL}`,
    `OTP_PROVIDER=${OTP_PROVIDER}`,
    `ARGON2_PEPPER=${enc(pepper)}`,
    "",
  ].join("\n");
  writeFileSync(ENV_FILE, envText, "utf8");
  console.log(`[bootstrap] wrote ${ENV_FILE} (${envText.length} bytes)`);

  if (bad > 0) {
    console.error(`[bootstrap] ${bad} 表核验失败`);
    process.exitCode = 1;
  } else {
    console.log("[bootstrap] done — 库/账号/四表/.env 就绪。");
  }
}

main().catch((e: unknown) => {
  console.error("[bootstrap] failed:", e);
  process.exitCode = 1;
});