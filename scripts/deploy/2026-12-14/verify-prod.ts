/**
 * U6（用户中心 /account：头像 / 用户名 / 安全邮箱 / 重设密码）生产升级 — 回读核验脚本
 * （scripts/deploy/2026-12-14/）。
 *
 *   性质：**只读**（SELECT information_schema + 计数），不写库、不建表、不回填。
 *   目的：升级（git pull + rebuild + restart）前/后确认生产库具备 U6 路径依赖的表列。
 *
 *   ⚠️ 本次升级**含 schema 0003**（对照 V4 零 schema）：user_info 加
 *      security_email varchar(320) NULL + avatar_key varchar(255) NULL（migrate:0003）。
 *      本脚本核验 U6 依赖列；0003 未跑 → security_email/avatar_key 缺 → 升级受阻。
 *
 * 用法（生产机，仓库根目录）—— 两种皆可：
 *   npx tsx scripts/deploy/2026-12-14/verify-prod.ts          # 自加载 .env.local（推荐）
 *   node --env-file=.env.local --import tsx scripts/deploy/2026-12-14/verify-prod.ts
 *   （脚本在 DATABASE_URL 缺席时自动从仓库根 .env.local 解析；--env-file 形式仍优先。）
 *
 * 核验项：
 *   ① **0003（本次）**：user_info.security_email（varchar(320) NULL）+ avatar_key（varchar(255) NULL）。
 *   ② user_info.extra（json；setAvatarAction 写 extra.avatar）+ username（改用户名）。
 *   ③ auth_credential.password_hash（resetPasswordAction 重设密码）。
 *   ④ D24：user_info.vblog_id（NOT NULL + uk_vblog_id）—— 沿用，SessionUser.vblogId 依赖。
 *   ⑤ OTP 依赖：user_info.security_email 可空可重复（sendSecurityEmailOtp "bind" 校验目标）。
 *   ⑥ 行数概览（user_info / auth_credential；仅读，升级后对照）。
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

/**
 * (表, 列, 期望类型片段, 说明) —— 存在性 + 类型核验。
 * typeLike 用 COLUMN_TYPE 的子串匹配（如 "varchar(320)"）；传 "" = 只核存在。
 */
const REQUIRED_POINTS: Array<[string, string, string, string]> = [
  ["user_info", "security_email", "varchar(320)", "U6 安全邮箱（setSecurityEmailAction / sendSecurityEmailOtp）"],
  ["user_info", "avatar_key", "varchar(255)", "U6 头像冗余列（extra.avatar 同源；0003）"],
  ["user_info", "extra", "json", "U6 头像存储（setAvatarAction → extra.avatar JSON patch）"],
  ["user_info", "username", "varchar(128)", "U6 改用户名（setUsernameAction）"],
  ["auth_credential", "password_hash", "varchar(255)", "U6 重设密码（resetPasswordAction）"],
];

/** D24：user_info.vblog_id 唯一索引（SessionUser.vblogId / /u/<vblogId> 路由；migrate:0002 建）。 */
const D24_UNIQUE_INDEX = "uk_vblog_id";

/** 本次（U6）新增 server actions（rebuild 注册；人工对照 src/app/actions/account.ts）。 */
const NEW_ACTIONS = [
  "setAvatarAction",
  "getAvatarAction",
  "checkUsernameAction",
  "setUsernameAction",
  "sendResetOtpAction",
  "resetPasswordAction",
  "sendSecurityEmailOtpAction",
  "setSecurityEmailAction",
];

/** 本次（U6）新路由（rebuild 生效；人工对照）。 */
const NEW_ROUTES = ["/account（ƒ 动态，instant=false — 非 PPR，首访完整渲染）"];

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

  /* ① U6 依赖列存在性 + 类型（0003：security_email / avatar_key） */
  console.log("① U6 依赖列（0003 本次 + 既有）：");
  for (const [t, col, typeLike, why] of REQUIRED_POINTS) {
    const [r] = (await c.query(
      `SELECT COLUMN_TYPE, IS_NULLABLE, CHARACTER_MAXIMUM_LENGTH
         FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [t, col],
    )) as [
      Array<{ COLUMN_TYPE: string; IS_NULLABLE: string; CHARACTER_MAXIMUM_LENGTH: number }>,
      unknown,
    ];
    if (r.length === 0) {
      const hint =
        col === "security_email" || col === "avatar_key"
          ? "— 0003 未跑（先 npm run migrate:0003）"
          : "— 缺列";
      console.error(`  ✗ ${t}.${col}（${why}）${hint}`);
      bad++;
      continue;
    }
    const ct = r[0].COLUMN_TYPE;
    const typeOk = typeLike === "" || ct.includes(typeLike);
    if (typeOk) {
      console.log(`  ✓ ${t}.${col}（${ct}，${why}）`);
    } else {
      console.error(
        `  ✗ ${t}.${col}（期望含 ${typeLike}，实得 ${ct}）— ${why}`,
      );
      bad++;
    }
  }

  /* ② security_email 可空可重复（OTP "bind" 校验目标；非唯一约束） */
  console.log("\n② security_email 语义（可空、非唯一 — sendSecurityEmailOtp bind 目标）：");
  const [se] = (await c.query(
    `SELECT IS_NULLABLE FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_info' AND COLUMN_NAME = 'security_email'`,
  )) as [Array<{ IS_NULLABLE: string }>, unknown];
  if (se.length === 0) {
    console.error("  ✗ security_email — 缺列（0003 未跑）");
    bad++;
  } else if (se[0].IS_NULLABLE === "YES") {
    console.log("  ✓ security_email NULL（可空 — 未设安全邮箱的用户合法）");
  } else {
    console.error("  ✗ security_email NOT NULL — 应为 NULL（0003 定义可空）");
    bad++;
  }
  const [seIdx] = (await c.query(
    `SELECT COUNT(*) AS n FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_info'
        AND COLUMN_NAME = 'security_email' AND NON_UNIQUE = 0`,
  )) as [InfoRow[], unknown];
  if (Number(seIdx[0]?.n ?? 0) === 0) {
    console.log("  ✓ security_email 无唯一索引（可重复 — 多用户可同邮箱）");
  } else {
    console.error("  ✗ security_email 有唯一索引 — 应可重复（多用户同邮箱合法）");
    bad++;
  }

  /* ③ D24：user_info.vblog_id 列 + NOT NULL + uk_vblog_id（沿用 2026-12-12） */
  console.log("\n③ D24 user_info.vblog_id（沿用 2026-12-12，SessionUser.vblogId 依赖）：");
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
    console.log(`  ✓ user_info.${D24_UNIQUE_INDEX}（/u/<vblogId> 路由定位依赖）`);
  } else {
    console.error(`  ✗ user_info.${D24_UNIQUE_INDEX} — 缺唯一索引（migrate:0002 未收尾）`);
    bad++;
  }

  /* ④ 行数概览（只读） */
  console.log("\n④ 行数概览：");
  for (const t of ["user_info", "auth_credential"]) {
    const [r] = (await c.query(`SELECT COUNT(*) AS n FROM \`${t}\``)) as [InfoRow[], unknown];
    console.log(`  · ${t}: ${r[0]?.n ?? 0}`);
  }

  await c.end();

  /* ⑤ 本次（U6）新增 server actions + 路由（rebuild 注册，人工对照） */
  console.log("\n⑤ 本次（U6）新增 server actions（rebuild 注册，人工对照 src/app/actions/account.ts）：");
  for (const a of NEW_ACTIONS) console.log(`  · ${a}`);
  console.log("\n  新路由：");
  for (const r of NEW_ROUTES) console.log(`  · ${r}`);

  if (bad > 0) {
    console.error(
      `\n[verify-prod] ${bad} 项核验失败 — 升级前须补齐：\n` +
        `  · security_email / avatar_key 缺 → 先跑 npm run migrate:0003（0003 本次）。\n` +
        `  · vblog_id 缺列/索引 → 先跑 npm run migrate:0002（沿用基线）。\n` +
        `  · 其余缺列 → 对照 schema.ts 基线。`,
    );
    process.exitCode = 1;
  } else {
    console.log(
      "\n[verify-prod] done — U6 依赖列（0003 security_email/avatar_key + extra/username/password_hash）" +
        "+ D24 vblog_id 齐备，可升级（git pull + migrate:0003 + rebuild + restart）。",
    );
  }
}

main().catch((e: unknown) => {
  console.error("[verify-prod] failed:", e);
  process.exit(1);
});