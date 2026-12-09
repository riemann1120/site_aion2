/**
 * U2f 增量迁移 — auth_credential / user_info 已存在时的增量 DDL。
 *
 *   1. timestamp → datetime(3)（auth_credential.last_login_at / created_at, user_info.created_at）
 *   2. 旧行 UTC→CST 平移（+8h）
 *   3. user_info ADD client_info / register_ip
 *   4. CREATE user_login_log / user_logout_log（含索引 + FK）
 *
 * 用法：npm run migrate（或 npx tsx scripts/migrate.ts）
 */

import mysql from "mysql2/promise";

const STMTS: string[] = [
  // ── auth_credential: timestamp → datetime(3) ──
  "ALTER TABLE `auth_credential` MODIFY `last_login_at` datetime(3) NULL",
  "ALTER TABLE `auth_credential` MODIFY `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)",
  // 旧行平移：timestamp(UTC字面量) → datetime(CST字面量)
  "UPDATE `auth_credential` SET `created_at` = DATE_ADD(`created_at`, INTERVAL 8 HOUR)",
  "UPDATE `auth_credential` SET `last_login_at` = DATE_ADD(`last_login_at`, INTERVAL 8 HOUR) WHERE `last_login_at` IS NOT NULL",

  // ── user_info: timestamp → datetime(3) + 平移 + 新列 ──
  "ALTER TABLE `user_info` MODIFY `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)",
  "UPDATE `user_info` SET `created_at` = DATE_ADD(`created_at`, INTERVAL 8 HOUR)",
  "ALTER TABLE `user_info` ADD COLUMN `client_info` varchar(512) NULL AFTER `role`",
  "ALTER TABLE `user_info` ADD COLUMN `register_ip` varchar(45) NULL AFTER `client_info`",

  // ── user_login_log ──
  `CREATE TABLE IF NOT EXISTS \`user_login_log\` (
    \`id\` int unsigned AUTO_INCREMENT NOT NULL,
    \`user_id\` int unsigned NOT NULL,
    \`session_key\` varchar(64) NOT NULL,
    \`ip\` varchar(45),
    \`user_agent\` varchar(512),
    \`source\` varchar(16) NOT NULL DEFAULT 'web',
    \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT \`user_login_log_id\` PRIMARY KEY(\`id\`)
  )`,
  "CREATE INDEX `idx_login_log_user_created` ON `user_login_log` (`user_id`,`created_at`)",
  "CREATE INDEX `idx_login_log_created` ON `user_login_log` (`created_at`)",
  "ALTER TABLE `user_login_log` ADD CONSTRAINT `fk_login_log_user` FOREIGN KEY (`user_id`) REFERENCES `user_info`(`id`) ON DELETE CASCADE",

  // ── user_logout_log ──
  `CREATE TABLE IF NOT EXISTS \`user_logout_log\` (
    \`id\` int unsigned AUTO_INCREMENT NOT NULL,
    \`user_id\` int unsigned NOT NULL,
    \`session_key\` varchar(64),
    \`ip\` varchar(45),
    \`user_agent\` varchar(512),
    \`source\` varchar(16) NOT NULL DEFAULT 'web',
    \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT \`user_logout_log_id\` PRIMARY KEY(\`id\`)
  )`,
  "CREATE INDEX `idx_logout_log_user_created` ON `user_logout_log` (`user_id`,`created_at`)",
  "ALTER TABLE `user_logout_log` ADD CONSTRAINT `fk_logout_log_user` FOREIGN KEY (`user_id`) REFERENCES `user_info`(`id`) ON DELETE CASCADE",
];

type InfoRow = Record<string, string | number | null>;
type QueryResult = [InfoRow[], unknown];

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL not set");
  const u = new URL(url);
  const c = await mysql.createConnection({
    host: u.hostname,
    port: Number(u.port || 3306),
    user: u.username,
    password: decodeURIComponent(u.password),
    database: u.pathname.slice(1),
    connectTimeout: 15000,
    allowPublicKeyRetrieval: true,
  });

  await c.query("SET time_zone = '+08:00'");
  console.log("[u2f-migrate] time_zone pinned to +08:00");

  for (const [i, stmt] of STMTS.entries()) {
    const head = stmt.replace(/\s+/g, " ").slice(0, 90);
    console.log(`  [${i + 1}/${STMTS.length}] ${head}`);
    await c.query(stmt);
  }

  // 验证
  const [cols] = (await c.query(
    "SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, COLUMN_DEFAULT, EXTRA FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('auth_credential','user_info') ORDER BY TABLE_NAME, ORDINAL_POSITION",
  )) as QueryResult;
  console.log("\n== columns after migration ==");
  for (const r of cols) {
    console.log(`  ${r.TABLE_NAME} ${r.COLUMN_NAME} ${r.COLUMN_TYPE} default=${r.COLUMN_DEFAULT} extra=${r.EXTRA}`);
  }
  const [counts] = (await c.query(
    "SELECT (SELECT COUNT(*) FROM auth_credential) a, (SELECT COUNT(*) FROM user_info) u, (SELECT COUNT(*) FROM user_login_log) ll, (SELECT COUNT(*) FROM user_logout_log) lo",
  )) as QueryResult;
  console.log("\ncounts:", counts[0]);

  await c.end();
  console.log("[u2f-migrate] done.");
}

main().catch((e: unknown) => {
  console.error("[u2f-migrate] failed:", e);
  process.exitCode = 1;
});
