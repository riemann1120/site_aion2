/**
 * 微博 V2/V2.5/V2.5b 生产升级 — 回读核验脚本（scripts/deploy/2026-12-11/）。
 *
 *   性质：**只读**（SELECT information_schema + 计数），不写库、不建表。
 *   目的：升级（git pull + rebuild + restart）前/后确认生产库已具备 V2 互动写路径
 *         依赖的 9 张 vblog_* 表与关键列——本次升级**零 schema 变更**（migrations 仍为
 *         0000_u2f + 0001_boring_chamber），故只需核验既有表齐备，无需 migrate。
 *
 * 用法（生产机，仓库根目录）：
 *   npx tsx scripts/deploy/2026-12-11/verify-prod.ts
 *   （或：node --env-file=.env.local --import tsx scripts/deploy/2026-12-11/verify-prod.ts）
 *
 * 核验项：
 *   ① 9 张 vblog_* 表存在 + 列名清单与 dev 基线一致（EXPECTED_COLUMNS，同 2026-12-10）。
 *   ② V2 互动写路径依赖列点名检查（防基线漂移）：
 *      vblog_post.like_count/comment_count/repost_count、vblog_comment.reply_to_id、
 *      vblog_post_like.(post_id,user_id) 唯一、vblog_post.deleted_at（软删过滤）。
 *   ③ 行数概览（post/comment/like；仅读，判断是否有数据、升级后对照）。
 *
 * ⚠️ 无密钥字面量（密码经 DATABASE_URL env）。幂等可重跑。
 */

import mysql from "mysql2/promise";

type InfoRow = Record<string, string | number | null>;

/** 9 表列清单期望（与 dev 基线 / 2026-12-10 migrate.ts 一致）。 */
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

/** V2 互动写路径依赖的 (表, 列) 点名清单（防基线漂移；缺任一 → 升级受阻）。 */
const REQUIRED_POINTS: Array<[string, string, string]> = [
  ["vblog_post", "like_count", "toggleLikeAction 计数"],
  ["vblog_post", "comment_count", "createCommentAction 计数"],
  ["vblog_post", "repost_count", "createRepostAction 计数"],
  ["vblog_post", "repost_of_id", "转发行自引用（V2 D7）"],
  ["vblog_post", "deleted_at", "软删过滤（getFeed/getReposts/getComments）"],
  ["vblog_comment", "reply_to_id", "评论回复（V2 CommentList）"],
  ["vblog_comment", "deleted_at", "评论软删"],
];

/** V2 新增 server actions（rebuild 注册；此处仅列出供人工对照 actions 文件）。 */
const V2_ACTIONS = [
  "toggleLikeAction",
  "createCommentAction",
  "createRepostAction",
  "loadMoreAction",
];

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

  await c.query("SET time_zone = '+08:00'");
  console.log(`[verify-prod] target = ${u.pathname.slice(1)}（只读核验，不写库）\n`);

  let bad = 0;

  /* ① 9 表存在 + 列清单 */
  const [cols] = (await c.query(
    `SELECT TABLE_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY ORDINAL_POSITION) AS cs
       FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME LIKE 'vblog\\_%'
      GROUP BY TABLE_NAME`,
  )) as [InfoRow[], unknown];
  const byTable = new Map<string, string>();
  for (const r of cols) byTable.set(String(r.TABLE_NAME), String(r.cs));

  console.log("① 9 表 vblog_* 列清单：");
  for (const [t, expect] of Object.entries(EXPECTED_COLUMNS)) {
    const got = byTable.get(t);
    if (got === expect) {
      console.log(`  ✓ ${t}: ${expect.split(",").length} 列`);
    } else {
      console.error(`  ✗ ${t}: 期望 [${expect}]，实得 [${got ?? "（缺表）"}]`);
      bad++;
    }
  }

  /* ② V2 依赖列点名（防基线漂移） */
  console.log("\n② V2 互动写路径依赖列：");
  for (const [t, col, why] of REQUIRED_POINTS) {
    const [r] = (await c.query(
      `SELECT COUNT(*) AS n FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [t, col],
    )) as [InfoRow[], unknown];
    if (Number(r[0]?.n ?? 0) > 0) {
      console.log(`  ✓ ${t}.${col}（${why}）`);
    } else {
      console.error(`  ✗ ${t}.${col}（${why}）— 缺列`);
      bad++;
    }
  }

  /* ②b uk_like 唯一约束（toggleLikeAction ER_DUP_ENTRY 幂等依赖） */
  const [uk] = (await c.query(
    `SELECT COUNT(*) AS n FROM information_schema.TABLE_CONSTRAINTS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vblog_post_like'
        AND CONSTRAINT_NAME = 'uk_like'`,
  )) as [InfoRow[], unknown];
  if (Number(uk[0]?.n ?? 0) > 0) {
    console.log("  ✓ vblog_post_like.uk_like（toggleLike 幂等依赖）");
  } else {
    console.error("  ✗ vblog_post_like.uk_like — 缺唯一约束（toggleLike 可能重复插）");
    bad++;
  }

  /* ③ 行数概览（只读） */
  console.log("\n③ 行数概览：");
  for (const t of ["vblog_post", "vblog_comment", "vblog_post_like"]) {
    const [r] = (await c.query(`SELECT COUNT(*) AS n FROM \`${t}\``)) as [InfoRow[], unknown];
    console.log(`  · ${t}: ${r[0]?.n ?? 0}`);
  }

  await c.end();

  console.log(`\n④ 本次 V2 新增 server actions（rebuild 注册，人工对照 src/app/actions/weibo.ts）：`);
  for (const a of V2_ACTIONS) console.log(`  · ${a}`);

  if (bad > 0) {
    console.error(`\n[verify-prod] ${bad} 项核验失败 — 升级前须补齐。`);
    process.exitCode = 1;
  } else {
    console.log("\n[verify-prod] done — 9 表 + V2 依赖列齐备，可升级（git pull + rebuild + restart）。");
  }
}

main().catch((e: unknown) => {
  console.error("[verify-prod] failed:", e);
  process.exitCode = 1;
});