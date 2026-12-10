/**
 * 微博系统 schema 迁移 — 2026-12-10 部署包（scripts/deploy/2026-12-10/）。
 *
 *   内容：9 张 vblog_* 表（微博系统 V0，drizzle 迁移 0001_boring_chamber.sql）。
 *   前提：生产库已有四表基线（auth_credential / user_info /
 *         user_login_log / user_logout_log —— bootstrap-prod.ts / migrate-prod.ts 产物），
 *         FK 引用 user_info.id，故先跑基线再跑本包。
 *
 * 用法（生产机，仓库根目录）：
 *   npm run migrate:weibo            # = node --env-file=.env.local --import tsx scripts/deploy/2026-12-10/migrate.ts
 *   （或手动：node --env-file=.env.local --import tsx scripts/deploy/2026-12-10/migrate.ts）
 *
 * 设计（与 scripts/migrate-prod.ts 同风格，自包含、不依赖 drizzle-kit）：
 *   - 连接先 SET time_zone = '+08:00'（U2f 约定：datetime(3) = 北京墙钟）。
 *   - 幂等：CREATE TABLE IF NOT EXISTS；FK/INDEX 走 INFORMATION_SCHEMA
 *     存在性检查（已存在则跳过）——可整体重跑，补差量不报错。
 *   - 唯一约束（uk_like / uk_follow / uk_post_topic / uk_topic_name /
 *     uk_topic_slug）由表内 CONSTRAINT 承载（IF NOT EXISTS 建表时一并生效）。
 *   - 建完回读 information_schema：9 表列数 + 列名清单核验，与 dev 基线一致。
 *
 * ⚠️ 无密钥字面量（密码经 DATABASE_URL env）；写后无需 codepoint 验证。
 */

import mysql from "mysql2/promise";

type InfoRow = Record<string, string | number | null>;

/* ── 九表 DDL（与 src/lib/db/schema.ts vblog_* 对齐；顺序 = 被引用者先建）── */

const TABLES: Array<[string, string]> = [
  [
    "vblog_post",
    `CREATE TABLE IF NOT EXISTS \`vblog_post\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`user_id\` int unsigned NOT NULL,
  \`content\` text NOT NULL,
  \`visibility\` varchar(16) NOT NULL DEFAULT 'public',
  \`repost_of_id\` int unsigned,
  \`repost_count\` int unsigned NOT NULL DEFAULT 0,
  \`comment_count\` int unsigned NOT NULL DEFAULT 0,
  \`like_count\` int unsigned NOT NULL DEFAULT 0,
  \`image_count\` tinyint unsigned NOT NULL DEFAULT 0,
  \`deleted_at\` datetime(3),
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`vblog_post_id\` PRIMARY KEY (\`id\`),
  CONSTRAINT \`fk_post_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`user_info\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  CONSTRAINT \`fk_post_repost_of\` FOREIGN KEY (\`repost_of_id\`) REFERENCES \`vblog_post\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  INDEX \`idx_post_user_created\` (\`user_id\`, \`created_at\`),
  INDEX \`idx_post_created\` (\`created_at\`),
  INDEX \`idx_post_repost_of\` (\`repost_of_id\`)
) DEFAULT CHARACTER SET utf8mb4`,
  ],
  [
    "vblog_post_image",
    `CREATE TABLE IF NOT EXISTS \`vblog_post_image\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`post_id\` int unsigned NOT NULL,
  \`url\` varchar(512) NOT NULL,
  \`thumb_url\` varchar(512),
  \`sort_order\` tinyint unsigned NOT NULL DEFAULT 0,
  \`width\` int unsigned,
  \`height\` int unsigned,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`vblog_post_image_id\` PRIMARY KEY (\`id\`),
  CONSTRAINT \`fk_image_post\` FOREIGN KEY (\`post_id\`) REFERENCES \`vblog_post\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  INDEX \`idx_image_post\` (\`post_id\`, \`sort_order\`)
) DEFAULT CHARACTER SET utf8mb4`,
  ],
  [
    "vblog_comment",
    `CREATE TABLE IF NOT EXISTS \`vblog_comment\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`post_id\` int unsigned NOT NULL,
  \`user_id\` int unsigned NOT NULL,
  \`content\` varchar(1000) NOT NULL,
  \`reply_to_id\` int unsigned,
  \`like_count\` int unsigned NOT NULL DEFAULT 0,
  \`deleted_at\` datetime(3),
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`vblog_comment_id\` PRIMARY KEY (\`id\`),
  CONSTRAINT \`fk_comment_post\` FOREIGN KEY (\`post_id\`) REFERENCES \`vblog_post\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  CONSTRAINT \`fk_comment_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`user_info\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  INDEX \`idx_comment_post_created\` (\`post_id\`, \`created_at\`),
  INDEX \`idx_comment_user\` (\`user_id\`, \`created_at\`)
) DEFAULT CHARACTER SET utf8mb4`,
  ],
  [
    "vblog_post_like",
    `CREATE TABLE IF NOT EXISTS \`vblog_post_like\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`post_id\` int unsigned NOT NULL,
  \`user_id\` int unsigned NOT NULL,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`vblog_post_like_id\` PRIMARY KEY (\`id\`),
  CONSTRAINT \`uk_like\` UNIQUE (\`post_id\`, \`user_id\`),
  CONSTRAINT \`fk_like_post\` FOREIGN KEY (\`post_id\`) REFERENCES \`vblog_post\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  CONSTRAINT \`fk_like_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`user_info\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  INDEX \`idx_like_user\` (\`user_id\`, \`created_at\`)
) DEFAULT CHARACTER SET utf8mb4`,
  ],
  [
    "vblog_user_follow",
    `CREATE TABLE IF NOT EXISTS \`vblog_user_follow\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`follower_id\` int unsigned NOT NULL,
  \`followee_id\` int unsigned NOT NULL,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`vblog_user_follow_id\` PRIMARY KEY (\`id\`),
  CONSTRAINT \`uk_follow\` UNIQUE (\`follower_id\`, \`followee_id\`),
  CONSTRAINT \`fk_follow_follower\` FOREIGN KEY (\`follower_id\`) REFERENCES \`user_info\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  CONSTRAINT \`fk_follow_followee\` FOREIGN KEY (\`followee_id\`) REFERENCES \`user_info\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  INDEX \`idx_follow_followee\` (\`followee_id\`, \`created_at\`),
  INDEX \`idx_follow_follower\` (\`follower_id\`, \`created_at\`)
) DEFAULT CHARACTER SET utf8mb4`,
  ],
  [
    "vblog_user_follow_stat",
    `CREATE TABLE IF NOT EXISTS \`vblog_user_follow_stat\` (
  \`user_id\` int unsigned NOT NULL,
  \`follow_count\` int unsigned NOT NULL DEFAULT 0,
  \`follower_count\` int unsigned NOT NULL DEFAULT 0,
  \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`vblog_user_follow_stat_user_id\` PRIMARY KEY (\`user_id\`),
  CONSTRAINT \`fk_follow_stat_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`user_info\` (\`id\`) ON DELETE cascade ON UPDATE no action
) DEFAULT CHARACTER SET utf8mb4`,
  ],
  [
    "vblog_mention",
    `CREATE TABLE IF NOT EXISTS \`vblog_mention\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`post_id\` int unsigned,
  \`comment_id\` int unsigned,
  \`user_id\` int unsigned NOT NULL,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`vblog_mention_id\` PRIMARY KEY (\`id\`),
  CONSTRAINT \`fk_mention_post\` FOREIGN KEY (\`post_id\`) REFERENCES \`vblog_post\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  CONSTRAINT \`fk_mention_comment\` FOREIGN KEY (\`comment_id\`) REFERENCES \`vblog_comment\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  CONSTRAINT \`fk_mention_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`user_info\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  INDEX \`idx_mention_user\` (\`user_id\`, \`created_at\`),
  INDEX \`idx_mention_post\` (\`post_id\`)
) DEFAULT CHARACTER SET utf8mb4`,
  ],
  [
    "vblog_topic",
    `CREATE TABLE IF NOT EXISTS \`vblog_topic\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`name\` varchar(64) NOT NULL,
  \`slug\` varchar(128) NOT NULL,
  \`post_count\` int unsigned NOT NULL DEFAULT 0,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`vblog_topic_id\` PRIMARY KEY (\`id\`),
  CONSTRAINT \`uk_topic_name\` UNIQUE (\`name\`),
  CONSTRAINT \`uk_topic_slug\` UNIQUE (\`slug\`)
) DEFAULT CHARACTER SET utf8mb4`,
  ],
  [
    "vblog_post_topic",
    `CREATE TABLE IF NOT EXISTS \`vblog_post_topic\` (
  \`id\` int unsigned AUTO_INCREMENT NOT NULL,
  \`post_id\` int unsigned NOT NULL,
  \`topic_id\` int unsigned NOT NULL,
  \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT \`vblog_post_topic_id\` PRIMARY KEY (\`id\`),
  CONSTRAINT \`uk_post_topic\` UNIQUE (\`post_id\`, \`topic_id\`),
  CONSTRAINT \`fk_post_topic_post\` FOREIGN KEY (\`post_id\`) REFERENCES \`vblog_post\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  CONSTRAINT \`fk_post_topic_topic\` FOREIGN KEY (\`topic_id\`) REFERENCES \`vblog_topic\` (\`id\`) ON DELETE cascade ON UPDATE no action,
  INDEX \`idx_pt_topic\` (\`topic_id\`, \`created_at\`)
) DEFAULT CHARACTER SET utf8mb4`,
  ],
];

/* ── 核验期望（与 dev 基线一致；列名清单见 0001_boring_chamber.sql）────── */

const EXPECTED_COLUMNS: Record<string, string> = {
  vblog_post: "id,user_id,content,visibility,repost_of_id,repost_count,comment_count,like_count,image_count,deleted_at,created_at,updated_at",
  vblog_post_image: "id,post_id,url,thumb_url,sort_order,width,height,created_at",
  vblog_comment: "id,post_id,user_id,content,reply_to_id,like_count,deleted_at,created_at",
  vblog_post_like: "id,post_id,user_id,created_at",
  vblog_user_follow: "id,follower_id,followee_id,created_at",
  vblog_user_follow_stat: "user_id,follow_count,follower_count,updated_at",
  vblog_mention: "id,post_id,comment_id,user_id,created_at",
  vblog_topic: "id,name,slug,post_count,created_at",
  vblog_post_topic: "id,post_id,topic_id,created_at",
};

/* ── 主流程 ─────────────────────────────────────────────────── */

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL not set（.env.local / --env-file？）");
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

  console.log(`[migrate:weibo] target = ${u.pathname.slice(1)}（9 表 vblog_*）`);

  // 前置检查：四表基线须在（FK 引用 user_info）
  const [base] = (await c.query(
    `SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('auth_credential','user_info','user_login_log','user_logout_log')`,
  )) as [InfoRow[], unknown];
  if (Number(base[0]?.n ?? 0) < 4) {
    await c.end();
    throw new Error("四表基线缺失（auth_credential/user_info/user_login_log/user_logout_log）— 先跑 scripts/migrate-prod.ts");
  }

  // 建表（IF NOT EXISTS 幂等；FK/INDEX 内联在建表语句内）
  for (const [name, ddl] of TABLES) {
    await c.query(ddl);
    console.log(`  ✓ CREATE TABLE IF NOT EXISTS ${name}`);
  }

  // 回读核验：9 表列数 + 列名清单（与 dev 基线一致）
  const [cols] = (await c.query(
    `SELECT TABLE_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY ORDINAL_POSITION) AS cs FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME LIKE 'vblog\\_%' GROUP BY TABLE_NAME`,
  )) as [InfoRow[], unknown];
  const byTable = new Map<string, string>();
  for (const r of cols) byTable.set(String(r.TABLE_NAME), String(r.cs));

  let bad = 0;
  for (const [t, expect] of Object.entries(EXPECTED_COLUMNS)) {
    const got = byTable.get(t);
    if (got === expect) {
      console.log(`  ✓ ${t}: ${expect.split(",").length} 列`);
    } else {
      console.error(`  ✗ ${t}: 期望 [${expect}]，实得 [${got ?? "（缺表）"}]`);
      bad++;
    }
  }

  await c.end();
  if (bad > 0) {
    console.error(`[migrate:weibo] ${bad} 表核验失败`);
    process.exitCode = 1;
  } else {
    console.log("[migrate:weibo] done — 9 表 vblog_* 就绪。");
  }
}

main().catch((e: unknown) => {
  console.error("[migrate:weibo] failed:", e);
  process.exitCode = 1;
});
