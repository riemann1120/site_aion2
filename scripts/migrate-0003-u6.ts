/**
 * 0003 迁移：user_info.security_email + avatar_key（U6 用户中心）。
 *
 * user_info 加列 security_email varchar(320) NULL（安全邮箱，账号找回）
 * + avatar_key varchar(255) NULL（头像 dataURL；extra.avatar 同源冗余列）。
 * 幂等（列存在即跳过）。无回填、无索引（安全邮箱可空可重复；avatar_key 仅存引用）。
 *
 * 用法：npm run migrate src/lib/db/migrations/0003_u6_user_info.sql
 *   （= node --env-file=.env.local --import tsx scripts/migrate.ts <file>）
 */

import mysql from "mysql2/promise";

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL not set（--env-file 未生效？）");

  const u = new URL(url);
  const c = await mysql.createConnection({
    host: u.hostname,
    port: Number(u.port || 3306),
    user: u.username,
    password: decodeURIComponent(u.password),
    database: u.pathname.slice(1),
    allowPublicKeyRetrieval: true,
  });
  await c.query("SET time_zone = '+08:00'");

  /* 1. security_email（若不存在） */
  const [cols1] = await c.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_info'
       AND COLUMN_NAME = 'security_email'`,
  ) as [Array<{ COLUMN_NAME: string }>, unknown];

  if (cols1.length === 0) {
    await c.query(
      "ALTER TABLE `user_info` ADD COLUMN `security_email` varchar(320) NULL",
    );
    console.log("✓ ADD COLUMN user_info.security_email");
  } else {
    console.log("· security_email exists");
  }

  /* 2. avatar_key（若不存在） */
  const [cols2] = await c.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_info'
       AND COLUMN_NAME = 'avatar_key'`,
  ) as [Array<{ COLUMN_NAME: string }>, unknown];

  if (cols2.length === 0) {
    await c.query(
      "ALTER TABLE `user_info` ADD COLUMN `avatar_key` varchar(255) NULL",
    );
    console.log("✓ ADD COLUMN user_info.avatar_key");
  } else {
    console.log("· avatar_key exists");
  }

  /* 3. 校验（两列均存在且可空） */
  const [check] = await c.query(
    `SELECT COLUMN_NAME, IS_NULLABLE, CHARACTER_MAXIMUM_LENGTH
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_info'
       AND COLUMN_NAME IN ('security_email', 'avatar_key')`,
  ) as [Array<{ COLUMN_NAME: string; IS_NULLABLE: string; CHARACTER_MAXIMUM_LENGTH: number }>, unknown];

  const names = check.map((r) => r.COLUMN_NAME).sort();
  const ok =
    names.length === 2 &&
    names[0] === "avatar_key" &&
    names[1] === "security_email" &&
    check.every((r) => r.IS_NULLABLE === "YES");
  if (ok) {
    console.log("✓ 0003 OK — security_email + avatar_key（nullable）");
  } else {
    console.error("✗ 0003 校验失败:", JSON.stringify(check));
    process.exitCode = 1;
  }

  await c.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
