/**
 * 论坛改版数据回填 — 2026-12-25 部署包（scripts/deploy/2026-12-25/）。
 *
 *   前提：先执行 migrate.ts（列已就位）。
 *   顺序：npm run migrate:forum [-- --dry-run] → npm run backfill:forum [-- --dry-run]
 *
 * 回填内容（全部幂等：WHERE 条件保证「只更新与目标值不同的行」，重跑 = 0 行受影响）：
 *   ① vblog_post.title             ← 正文前 60 字（去换行/首尾空格），空则 '无标题'
 *   ② vblog_post.last_reply_at     ← 最新未删评论时间，无评论 = created_at
 *   ③ vblog_post.last_reply_user_id← 最新未删评论作者，无评论 = NULL
 *   ④ vblog_comment.floor          ← 帖内按 (created_at ASC, id ASC) 的 1 起楼层号
 *   ⑤ vblog_topic.post_count       ← 按 vblog_post_topic 实际可见主题数重算（消除计数漂移）
 *   ⑥ 收尾 DDL：uk_comment_post_floor 唯一索引 + title/floor 去 DEFAULT（对齐 schema.ts）
 *
 * 用法：
 *   npm run backfill:forum -- --dry-run   # 预览各项待回填行数与收尾 DDL，不写库
 *   npm run backfill:forum               # 执行回填 + 收尾 DDL + 回读核验
 *
 * ⚠️ uk_comment_post_floor 只能在 ④ 完成后创建（旧评论 floor 默认 0 会撞唯一键）。
 * ⚠️ 无密钥字面量（密码经 DATABASE_URL env）。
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

const TITLE_EXPR =
  "LEFT(TRIM(REPLACE(REPLACE(`content`, '\\r', ' '), '\\n', ' ')), 60)";
const LAST_REPLY_AT_EXPR = `COALESCE(
  (SELECT MAX(c.\`created_at\`) FROM \`vblog_comment\` c
    WHERE c.\`post_id\` = p.\`id\` AND c.\`deleted_at\` IS NULL),
  p.\`created_at\`
)`;
const LAST_REPLY_USER_EXPR = `(
  SELECT c.\`user_id\` FROM \`vblog_comment\` c
   WHERE c.\`post_id\` = p.\`id\` AND c.\`deleted_at\` IS NULL
   ORDER BY c.\`created_at\` DESC, c.\`id\` DESC LIMIT 1
)`;
const TOPIC_COUNT_EXPR = `(
  SELECT COUNT(*) FROM \`vblog_post_topic\` pt
  JOIN \`vblog_post\` p ON p.\`id\` = pt.\`post_id\`
   WHERE pt.\`topic_id\` = t.\`id\`
     AND p.\`deleted_at\` IS NULL AND p.\`visibility\` = 'public'
)`;

interface BackfillStep {
  name: string;
  countSql: string;
  updateSql: string;
}

const STEPS: BackfillStep[] = [
  {
    name: "vblog_post.title（旧帖回填正文前 60 字）",
    countSql: "SELECT COUNT(*) AS n FROM `vblog_post` WHERE TRIM(`title`) = ''",
    updateSql: `UPDATE \`vblog_post\`
       SET \`title\` = CASE WHEN TRIM(${TITLE_EXPR}) = '' THEN '无标题' ELSE ${TITLE_EXPR} END
       WHERE TRIM(\`title\`) = ''`,
  },
  {
    name: "vblog_post.last_reply_at（最后回复时间）",
    countSql: `SELECT COUNT(*) AS n FROM \`vblog_post\` p
       WHERE NOT (p.\`last_reply_at\` <=> ${LAST_REPLY_AT_EXPR})`,
    updateSql: `UPDATE \`vblog_post\` p SET p.\`last_reply_at\` = ${LAST_REPLY_AT_EXPR}
       WHERE NOT (p.\`last_reply_at\` <=> ${LAST_REPLY_AT_EXPR})`,
  },
  {
    name: "vblog_post.last_reply_user_id（最后回复人）",
    countSql: `SELECT COUNT(*) AS n FROM \`vblog_post\` p
       WHERE NOT (p.\`last_reply_user_id\` <=> ${LAST_REPLY_USER_EXPR})`,
    updateSql: `UPDATE \`vblog_post\` p SET p.\`last_reply_user_id\` = ${LAST_REPLY_USER_EXPR}
       WHERE NOT (p.\`last_reply_user_id\` <=> ${LAST_REPLY_USER_EXPR})`,
  },
  {
    name: "vblog_comment.floor（帖内楼层号 1 起）",
    countSql: "SELECT COUNT(*) AS n FROM `vblog_comment` WHERE `floor` = 0",
    // 仅填 floor=0 的行；以该帖现有 MAX(floor) 为偏移，故可安全续跑、不撞唯一键
    updateSql: `UPDATE \`vblog_comment\` c
       JOIN (
         SELECT c2.\`id\`,
                ROW_NUMBER() OVER (PARTITION BY c2.\`post_id\` ORDER BY c2.\`created_at\` ASC, c2.\`id\` ASC) AS rn
           FROM \`vblog_comment\` c2
          WHERE c2.\`floor\` = 0
       ) t ON t.\`id\` = c.\`id\`
       JOIN (
         SELECT \`post_id\`, MAX(\`floor\`) AS max_floor FROM \`vblog_comment\` GROUP BY \`post_id\`
       ) m ON m.\`post_id\` = c.\`post_id\`
       SET c.\`floor\` = m.max_floor + t.rn`,
  },
  {
    name: "vblog_topic.post_count（按可见主题数重算）",
    countSql: `SELECT COUNT(*) AS n FROM \`vblog_topic\` t
       WHERE NOT (t.\`post_count\` <=> ${TOPIC_COUNT_EXPR})`,
    updateSql: `UPDATE \`vblog_topic\` t SET t.\`post_count\` = ${TOPIC_COUNT_EXPR}
       WHERE NOT (t.\`post_count\` <=> ${TOPIC_COUNT_EXPR})`,
  },
];

interface FinalizeStep {
  name: string;
  checkSql: string;
  sql: string;
}

/** 收尾 DDL：使列定义与唯一索引与 schema.ts / 0004_forum.sql 终态一致 */
const FINALIZE: FinalizeStep[] = [
  {
    name: "INDEX vblog_comment.uk_comment_post_floor",
    checkSql: `SELECT INDEX_NAME AS k FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vblog_comment'
          AND INDEX_NAME = 'uk_comment_post_floor'`,
    sql: "ALTER TABLE `vblog_comment` ADD UNIQUE INDEX `uk_comment_post_floor` (`post_id`, `floor`)",
  },
  {
    name: "MODIFY vblog_comment.floor（去 DEFAULT）",
    checkSql: `SELECT COLUMN_NAME AS k FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vblog_comment'
          AND COLUMN_NAME = 'floor' AND COLUMN_DEFAULT IS NULL`,
    sql: "ALTER TABLE `vblog_comment` MODIFY COLUMN `floor` int unsigned NOT NULL",
  },
  {
    name: "MODIFY vblog_post.title（去 DEFAULT）",
    checkSql: `SELECT COLUMN_NAME AS k FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vblog_post'
          AND COLUMN_NAME = 'title' AND COLUMN_DEFAULT IS NULL`,
    sql: "ALTER TABLE `vblog_post` MODIFY COLUMN `title` varchar(120) NOT NULL",
  },
];

async function countOf(c: mysql.Connection, sql: string): Promise<number> {
  const [rows] = (await c.query(sql)) as [InfoRow[], unknown];
  return Number(rows[0]?.n ?? 0);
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
    `[backfill:forum] target = ${u.pathname.slice(1)} · mode = ${dryRun ? "DRY-RUN（只读）" : "APPLY"}`,
  );

  // 前置检查：迁移列须已就位
  const [cols] = (await c.query(
    `SELECT COLUMN_NAME AS k FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('vblog_post', 'vblog_comment')
        AND COLUMN_NAME IN ('title','category','last_reply_at','last_reply_user_id','is_pinned','is_locked','floor')`,
  )) as [InfoRow[], unknown];
  const have = new Set(cols.map((r) => String(r.k)));
  const need = [
    "title", "category", "last_reply_at", "last_reply_user_id",
    "is_pinned", "is_locked", "floor",
  ];
  const missing = need.filter((n) => !have.has(n));
  if (missing.length > 0) {
    await c.end();
    throw new Error(`迁移列缺失 [${missing.join(", ")}] — 先执行 npm run migrate:forum`);
  }

  let totalTodo = 0;
  for (const step of STEPS) {
    const n = await countOf(c, step.countSql);
    totalTodo += n;
    console.log(`  ${dryRun ? "[dry]" : "  "} ${step.name} — 待回填 ${n} 行`);
    if (!dryRun && n > 0) {
      await c.query(step.updateSql);
      const after = await countOf(c, step.countSql);
      if (after !== 0) {
        throw new Error(`${step.name} 回填后仍有 ${after} 行未收敛`);
      }
      console.log(`       ✓ 已更新 ${n} 行，回读 0 行残留`);
    }
  }

  let finalizeTodo = 0;
  for (const step of FINALIZE) {
    const [rows] = (await c.query(step.checkSql)) as [InfoRow[], unknown];
    if (rows.length > 0) {
      console.log(`  · ${step.name}（已就绪，跳过）`);
      continue;
    }
    finalizeTodo++;
    console.log(`  ${dryRun ? "[dry]" : "  "} ${step.name}`);
    console.log(`       ${step.sql}`);
    if (!dryRun) await c.query(step.sql);
  }

  // 回读核验（APPLY 模式）
  if (!dryRun) {
    const emptyTitle = await countOf(c, "SELECT COUNT(*) AS n FROM `vblog_post` WHERE TRIM(`title`) = ''");
    const zeroFloor = await countOf(c, "SELECT COUNT(*) AS n FROM `vblog_comment` WHERE `floor` = 0");
    const badReplyAt = await countOf(c, `SELECT COUNT(*) AS n FROM \`vblog_post\` p WHERE NOT (p.\`last_reply_at\` <=> ${LAST_REPLY_AT_EXPR})`);
    const badReplyUser = await countOf(c, `SELECT COUNT(*) AS n FROM \`vblog_post\` p WHERE NOT (p.\`last_reply_user_id\` <=> ${LAST_REPLY_USER_EXPR})`);
    const badTopicCount = await countOf(c, `SELECT COUNT(*) AS n FROM \`vblog_topic\` t WHERE NOT (t.\`post_count\` <=> ${TOPIC_COUNT_EXPR})`);
    const checks: Array<[string, number]> = [
      ["空标题", emptyTitle],
      ["未分配楼层", zeroFloor],
      ["last_reply_at 不一致", badReplyAt],
      ["last_reply_user_id 不一致", badReplyUser],
      ["topic.post_count 不一致", badTopicCount],
    ];
    let bad = 0;
    for (const [label, n] of checks) {
      if (n === 0) console.log(`  ✓ ${label}: 0`);
      else {
        console.error(`  ✗ ${label}: ${n}`);
        bad++;
      }
    }
    await c.end();
    if (bad > 0) {
      console.error(`[backfill:forum] ${bad} 项核验失败`);
      process.exitCode = 1;
    } else {
      console.log(`[backfill:forum] done — 待回填 ${totalTodo} 行 / 收尾 DDL ${finalizeTodo} 项；幂等可重跑。`);
    }
  } else {
    await c.end();
    console.log(
      `[backfill:forum] DRY-RUN — 待回填 ${totalTodo} 行 / 收尾 DDL ${finalizeTodo} 项（未写入任何数据）`,
    );
  }
}

main().catch((e: unknown) => {
  console.error("[backfill:forum] failed:", e);
  process.exitCode = 1;
});
