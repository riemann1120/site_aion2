/**
 * 微博 V4（搜索 /search + 软删 deletePostAction）生产升级 — 回读核验脚本（scripts/deploy/2026-12-13/）。
 *
 *   性质：**只读**（SELECT information_schema + 计数），不写库、不建表、不回填。
 *   目的：升级（git pull + rebuild + restart）前/后确认生产库具备 V4 搜索/软删路径
 *         依赖的表列（零 schema 变更，全走既有 9 表 + user_info）。
 *
 *   ⚠️ 本次升级**零 schema**（对照 2026-12-12 有 schema）：不跑 migrate。
 *      本脚本核验 V4 依赖列（vblog_post.content/visibility/deleted_at、user_info.username）
 *      与 D24 vblog_id（沿用 2026-12-12，防基线漂移）。
 *
 * 用法（生产机，仓库根目录）—— 两种皆可：
 *   npx tsx scripts/deploy/2026-12-13/verify-prod.ts          # 自加载 .env.local（推荐）
 *   node --env-file=.env.local --import tsx scripts/deploy/2026-12-13/verify-prod.ts
 *   （脚本在 DATABASE_URL 缺席时自动从仓库根 .env.local 解析；--env-file 形式仍优先。）
 *
 * 核验项：
 *   ① 9 张 vblog_* 表存在 + 列名清单与 dev 基线一致（EXPECTED_COLUMNS，同 2026-12-10/11/12）。
 *   ② V2/V3 写读路径依赖列点名（防基线漂移）。
 *   ③ **V4：vblog_post.content/visibility/deleted_at + user_info.username 点名**（搜索 LIKE + S2 可见性门）。
 *   ④ D24：user_info.vblog_id（NOT NULL + uk_vblog_id）—— 沿用 2026-12-12（searchUsers 依赖）。
 *   ⑤ uk_like / uk_follow 唯一约束（toggleLike / toggleFollow 幂等依赖）。
 *   ⑥ 行数概览（post/comment/like/follow/user_info；仅读，升级后对照）。
 *
 * ⚠️ 无密钥字面量（密码经 DATABASE_URL env）。幂等可重跑。
 */

import mysql from "mysql2/promise";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

type InfoRow = Record<string, string | number | null>;

/**
 * 自加载 .env.local（零依赖；无 dotenv）。
 *   `npx tsx` / `tsx` 不自动读 .env.local —— 若 DATABASE_URL 缺席，从仓库根
 *   `.env.local` 解析 KEY=***（仅当 process.env 未设时补，不覆盖 runtime env），
 *   使脚本在任意调用方式下都能跑（不必记得 --env-file=.env.local）。
 *   注：`--env-file` 形式（node --env-file=.env.local --import tsx …）仍优先。
 */
function loadEnvLocalIfMissing(): void {
  if (process.env.DATABASE_URL) return; // runtime/--env-file 已给 → 不覆盖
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

/** V2/V3 写读路径依赖的 (表, 列) 点名清单（防基线漂移；缺任一 → 升级受阻）。 */
const REQUIRED_POINTS: Array<[string, string, string]> = [
  ["vblog_post", "like_count", "toggleLikeAction 计数"],
  ["vblog_post", "comment_count", "createCommentAction 计数"],
  ["vblog_post", "repost_count", "createRepostAction 计数"],
  ["vblog_post", "repost_of_id", "转发行自引用（V2 D7）"],
  ["vblog_post", "deleted_at", "软删过滤（getFeed/getReposts/getComments）"],
  ["vblog_comment", "reply_to_id", "评论回复（V2 CommentList）"],
  ["vblog_comment", "deleted_at", "评论软删"],
  ["vblog_user_follow", "follower_id", "toggleFollow（V3 关注）"],
  ["vblog_user_follow", "followee_id", "getFollowerList（V3 粉丝）"],
  ["vblog_user_follow_stat", "follow_count", "UserProfileCard 关注计数（V3）"],
  ["vblog_user_follow_stat", "follower_count", "UserProfileCard 粉丝计数（V3）"],
  ["vblog_topic", "slug", "话题页 /topic/<slug>（V3）"],
];

/** V4（本次）搜索/软删依赖列点名（缺任一 → /search 或软删受阻）。 */
const V4_POINTS: Array<[string, string, string]> = [
  ["vblog_post", "content", "searchPosts LIKE（内容搜索）"],
  ["vblog_post", "visibility", "S2 可见性门（public OR own-private）"],
  ["vblog_post", "deleted_at", "deletePostAction 软删 + 搜索排除已删"],
  ["user_info", "username", "searchUsers LIKE（用户名搜索）"],
];

/** D24：user_info.vblog_id 唯一索引（searchUsers 返回 vblogId；migrate:0002 建）。 */
const D24_UNIQUE_INDEX = "uk_vblog_id";

/** 本次（V4）新增 server actions（rebuild 注册；人工对照 actions 文件）。 */
const NEW_ACTIONS = [
  "deletePostAction",
  "searchPostsAction",
  "loadMoreSearchAction",
  "searchUsersAction",
  "loadMoreSearchUsersAction",
];

async function main(): Promise<void> {
  loadEnvLocalIfMissing();
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL not set（.env.local 缺？cwd 非仓库根？）");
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

  /* ② V2/V3 依赖列点名（防基线漂移） */
  console.log("\n② V2/V3 写读路径依赖列：");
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

  /* ③ V4（本次）搜索/软删依赖列点名 */
  console.log("\n③ V4 搜索/软删依赖列（本次新增点名）：");
  for (const [t, col, why] of V4_POINTS) {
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

  /* ④ D24：user_info.vblog_id 列 + NOT NULL + uk_vblog_id（沿用 2026-12-12） */
  console.log("\n④ D24 user_info.vblog_id（沿用 2026-12-12，searchUsers 依赖）：");
  const [vcol] = (await c.query(
    `SELECT IS_NULLABLE, COLUMN_TYPE FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_info' AND COLUMN_NAME = 'vblog_id'`,
  )) as [Array<{ IS_NULLABLE: string; COLUMN_TYPE: string }>, unknown];
  if (vcol.length === 0) {
    console.error("  ✗ user_info.vblog_id — 缺列（2026-12-12 基线应已含；先跑 npm run migrate:0002）");
    bad++;
  } else {
    const nullable = vcol[0].IS_NULLABLE === "YES";
    console.log(
      `  ${nullable ? "✗" : "✓"} user_info.vblog_id（${vcol[0].COLUMN_TYPE}${nullable ? "，仍 nullable — migrate:0002 未收尾" : "，NOT NULL"}）`,
    );
    if (nullable) bad++;
  }
  const [vidx] = (await c.query(
    `SELECT COUNT(*) AS n FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_info' AND INDEX_NAME = ?`,
    [D24_UNIQUE_INDEX],
  )) as [InfoRow[], unknown];
  if (Number(vidx[0]?.n ?? 0) > 0) {
    console.log(`  ✓ user_info.${D24_UNIQUE_INDEX}（searchUsers vblogId/路由定位依赖）`);
  } else {
    console.error(`  ✗ user_info.${D24_UNIQUE_INDEX} — 缺唯一索引（migrate:0002 未收尾）`);
    bad++;
  }
  /* vblog_id 回填完整性（NOT NULL 后应无空、全唯一） */
  const [vfill] = (await c.query(
    "SELECT COUNT(*) AS n, COUNT(DISTINCT vblog_id) AS d, SUM(vblog_id IS NULL OR vblog_id='') AS n_empty FROM user_info",
  )) as [Array<{ n: number; d: number; n_empty: number }>, unknown];
  const vf = vfill[0];
  if (vf && vf.n === vf.d && Number(vf.n_empty ?? 0) === 0) {
    console.log(`  ✓ vblog_id 回填完整（rows=${vf.n} distinct=${vf.d} empty=${vf.n_empty}）`);
  } else {
    console.error(
      `  ✗ vblog_id 回填不完整（rows=${vf?.n} distinct=${vf?.d} empty=${vf?.n_empty}）— 有重复/空值`,
    );
    bad++;
  }

  /* ⑤ 唯一约束（toggleLike / toggleFollow 幂等依赖） */
  console.log("\n⑤ 唯一约束（幂等依赖）：");
  for (const [t, cn, why] of [
    ["vblog_post_like", "uk_like", "toggleLike ER_DUP_ENTRY 幂等"],
    ["vblog_user_follow", "uk_follow", "toggleFollow ER_DUP_ENTRY 幂等"],
  ] as Array<[string, string, string]>) {
    const [r] = (await c.query(
      `SELECT COUNT(*) AS n FROM information_schema.TABLE_CONSTRAINTS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
      [t, cn],
    )) as [InfoRow[], unknown];
    if (Number(r[0]?.n ?? 0) > 0) {
      console.log(`  ✓ ${t}.${cn}（${why}）`);
    } else {
      console.error(`  ✗ ${t}.${cn}（${why}）— 缺唯一约束`);
      bad++;
    }
  }

  /* ⑥ 行数概览（只读） */
  console.log("\n⑥ 行数概览：");
  for (const t of ["vblog_post", "vblog_comment", "vblog_post_like", "vblog_user_follow", "user_info"]) {
    const [r] = (await c.query(`SELECT COUNT(*) AS n FROM \`${t}\``)) as [InfoRow[], unknown];
    console.log(`  · ${t}: ${r[0]?.n ?? 0}`);
  }

  await c.end();

  console.log(`\n⑦ 本次（V4）新增 server actions（rebuild 注册，人工对照 src/app/actions/weibo.ts）：`);
  for (const a of NEW_ACTIONS) console.log(`  · ${a}`);

  if (bad > 0) {
    console.error(`\n[verify-prod] ${bad} 项核验失败 — 升级前须补齐（V4 依赖列缺 → 对照基线；D24 缺列/索引 → 先跑 npm run migrate:0002）。`);
    process.exitCode = 1;
  } else {
    console.log("\n[verify-prod] done — 9 表 + V2/V3/V4 依赖列 + D24 vblog_id 齐备，可升级（git pull + rebuild + restart，零 schema）。");
  }
}

main().catch((e: unknown) => {
  console.error("[verify-prod] failed:", e);
  process.exit(1);
});
