/**
 * 0002 迁移：user_info.vblog_id（D24，vblog 路由标识）。
 *
 * user_info 加列 vblog_id varchar(16) NOT NULL UNIQUE，回填存量用户随机串。
 * base64url 8 字节（11 字符）；幂等（列/索引存在即跳过；NULL 行才回填）。
 *
 * 用法：node --env-file=.env.local --import tsx scripts/migrate-0002-vblog-id.ts
 *   （注册路径已由 createUserRecord 生成 vblog_id；本脚本只迁存量。）
 */

import mysql from "mysql2/promise";
import { generateVblogId } from "../src/lib/auth/vblog-id";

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

  /* 1. ADD COLUMN（若不存在）—— 先 nullable，回填后再 NOT NULL */
  const [cols] = await c.query(
    `SELECT COLUMN_NAME, IS_NULLABLE FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_info'
       AND COLUMN_NAME = 'vblog_id'`,
  ) as [Array<{ COLUMN_NAME: string; IS_NULLABLE: string }>, unknown];

  if (cols.length === 0) {
    await c.query("ALTER TABLE `user_info` ADD COLUMN `vblog_id` varchar(16) NULL");
    console.log("✓ ADD COLUMN user_info.vblog_id");
  } else {
    console.log("· column exists（nullable=" + cols[0].IS_NULLABLE + "）");
  }

  /* 2. 回填 NULL 行（逐个生成，UNIQUE 兜底重试） */
  const [nullRows] = await c.query(
    "SELECT id FROM user_info WHERE vblog_id IS NULL OR vblog_id = ''",
  ) as [Array<{ id: number }>, unknown];
  let filled = 0;
  for (const r of nullRows) {
    for (let attempt = 0; ; attempt++) {
      const vid = generateVblogId();
      try {
        await c.query("UPDATE user_info SET vblog_id = ? WHERE id = ?", [vid, r.id]);
        filled++;
        break;
      } catch (e) {
        const code = (e as { code?: string }).code;
        if (code !== "ER_DUP_ENTRY" || attempt >= 10) throw e;
        /* 碰撞（极低概率）→ 重试 */
      }
    }
  }
  console.log(`✓ backfilled ${filled} row(s)`);

  /* 3. NOT NULL（若仍 nullable） */
  const [cols2] = await c.query(
    `SELECT IS_NULLABLE FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_info'
       AND COLUMN_NAME = 'vblog_id'`,
  ) as [Array<{ IS_NULLABLE: string }>, unknown];
  if (cols2[0]?.IS_NULLABLE === "YES") {
    await c.query("ALTER TABLE `user_info` MODIFY COLUMN `vblog_id` varchar(16) NOT NULL");
    console.log("✓ MODIFY NOT NULL");
  } else {
    console.log("· already NOT NULL");
  }

  /* 4. UNIQUE INDEX（若不存在） */
  const [idx] = await c.query(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_info'
       AND INDEX_NAME = 'uk_vblog_id'`,
  ) as [Array<{ INDEX_NAME: string }>, unknown];
  if (idx.length === 0) {
    await c.query("CREATE UNIQUE INDEX `uk_vblog_id` ON `user_info` (`vblog_id`)");
    console.log("✓ CREATE UNIQUE INDEX uk_vblog_id");
  } else {
    console.log("· index exists");
  }

  /* 校验 */
  const [check] = await c.query(
    "SELECT COUNT(*) AS n, COUNT(DISTINCT vblog_id) AS d, SUM(vblog_id IS NULL OR vblog_id='') AS n_empty FROM user_info",
  ) as [Array<{ n: number; d: number; n_empty: number }>, unknown];
  const row = check[0];
  console.log(`rows=${row.n} distinct_vblog_id=${row.d} empty=${row.n_empty}`);
  if (row.n !== row.d || row.n_empty > 0) {
    console.error("✗ vblog_id 未唯一/有空值");
    process.exitCode = 1;
  } else {
    console.log("✓ 0002 OK");
  }

  await c.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});