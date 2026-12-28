/**
 * 后台系统默认用户组与权限种子（backfill）— 2026-12-28-admin 部署包。
 *
 *   前提：先执行 migrate.ts（6 张后台表已就位）。
 *   顺序：npm run migrate:admin [-- --dry-run] → npm run backfill:admin [-- --dry-run]
 *
 * 原则：**只补缺、不覆盖**（与 backfill:events 一致）：
 *   - 已有同 id / 同名的用户组 → 跳过（不改名、不改描述、不改 is_system）；
 *   - 已有 (group_id, permission) → 跳过（不冲掉后台权限矩阵的调整）；
 *   - 绝不平白创建任何 admin_user 白名单记录：生产首个超管由运维用
 *     `npm run admin:grant -- <username> --super` 显式授权。
 *
 * 数据源：与 src/lib/db/migrations/0006_admin.sql 的种子行保持一致。
 * 用法（生产机，仓库根目录）：
 *   npm run backfill:admin -- --dry-run   # 预览将写入的行，不写库
 *   npm run backfill:admin               # 写入缺失行 + 回读核验
 *
 * 无密钥字面量（密码经 DATABASE_URL env）；幂等可重跑（重跑 = 0 行）。
 */

import mysql from "mysql2/promise";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

type InfoRow = Record<string, string | number | null>;

interface GroupSeed {
  id: number;
  name: string;
  description: string;
  isSystem: number;
}

const GROUPS: GroupSeed[] = [
  { id: 1, name: "超级管理员", description: "拥有全部权限（含后续新增权限），不可删除或修改", isSystem: 1 },
  { id: 2, name: "内容编辑", description: "创建与编辑活动 / 新闻，保存草稿并提交审核", isSystem: 0 },
  { id: 3, name: "审核员", description: "审核待上线内容，通过或驳回", isSystem: 0 },
];

/** 权限键单源 = src/lib/admin/permissions.ts（超管组恒全部权限，无需显式授权限） */
const PERMISSIONS: Array<[number, string]> = [
  [2, "admin.access"],
  [2, "events.view"],
  [2, "events.edit"],
  [3, "admin.access"],
  [3, "events.view"],
  [3, "events.review"],
];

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

async function tableExists(c: mysql.Connection, table: string): Promise<boolean> {
  const [rows] = (await c.query(
    `SELECT TABLE_NAME AS k FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [table],
  )) as [InfoRow[], unknown];
  return rows.length > 0;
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
    `[backfill:admin] target = ${u.pathname.slice(1)} · mode = ${dryRun ? "DRY-RUN（只读）" : "APPLY"}`,
  );

  const missingTables: string[] = [];
  for (const t of ["admin_group", "admin_group_permission"]) {
    if (!(await tableExists(c, t))) missingTables.push(t);
  }
  if (missingTables.length > 0) {
    await c.end();
    throw new Error(`表缺失 [${missingTables.join(", ")}] — 先执行 npm run migrate:admin`);
  }

  // ── 1. 默认用户组 ──
  const [groupRows] = (await c.query(
    "SELECT `id`, `name`, `is_system` FROM `admin_group`",
  )) as [InfoRow[], unknown];
  const groupById = new Map<number, InfoRow>(groupRows.map((r) => [Number(r.id), r]));
  const groupNames = new Set(groupRows.map((r) => String(r.name)));

  let todo = 0;
  let inserted = 0;
  for (const g of GROUPS) {
    const byId = groupById.get(g.id);
    const nameConflict = groupNames.has(g.name) && (!byId || String(byId.name) !== g.name);
    if (nameConflict) {
      await c.end();
      throw new Error(`用户组名「${g.name}」已被其它 id 占用，请人工核查后再 backfill`);
    }
    if (byId) {
      console.log(`  · admin_group #${g.id}「${g.name}」（已存在，跳过）`);
      continue;
    }
    todo++;
    console.log(`  ${dryRun ? "[dry]" : "  "} + admin_group #${g.id}「${g.name}」is_system=${g.isSystem}`);
    if (!dryRun) {
      const [res] = (await c.query(
        "INSERT IGNORE INTO `admin_group` (`id`,`name`,`description`,`is_system`) VALUES (?,?,?,?)",
        [g.id, g.name, g.description, g.isSystem],
      )) as [mysql.ResultSetHeader, unknown];
      inserted += Number(res.affectedRows ?? 0);
    }
  }

  // ── 2. 默认组权限 ──
  const [permRows] = (await c.query(
    "SELECT `group_id`, `permission` FROM `admin_group_permission`",
  )) as [InfoRow[], unknown];
  const permSet = new Set(
    permRows.map((r) => `${Number(r.group_id)}:${String(r.permission)}`),
  );
  for (const [gid, perm] of PERMISSIONS) {
    const key = `${gid}:${perm}`;
    if (permSet.has(key)) {
      console.log(`  · admin_group_permission ${key}（已存在，跳过）`);
      continue;
    }
    todo++;
    console.log(`  ${dryRun ? "[dry]" : "  "} + admin_group_permission ${key}`);
    if (!dryRun) {
      const [res] = (await c.query(
        "INSERT IGNORE INTO `admin_group_permission` (`group_id`,`permission`) VALUES (?,?)",
        [gid, perm],
      )) as [mysql.ResultSetHeader, unknown];
      inserted += Number(res.affectedRows ?? 0);
    }
  }

  if (!dryRun) {
    // 回读核验
    const [finalGroups] = (await c.query(
      "SELECT `id`, `name`, `is_system` FROM `admin_group` ORDER BY `id`",
    )) as [InfoRow[], unknown];
    const [finalPerms] = (await c.query(
      "SELECT `group_id`, `permission` FROM `admin_group_permission` ORDER BY `group_id`, `permission`",
    )) as [InfoRow[], unknown];
    const fpSet = new Set(
      finalPerms.map((r) => `${Number(r.group_id)}:${String(r.permission)}`),
    );
    const [admins] = (await c.query(
      "SELECT COUNT(*) AS n FROM `admin_user`",
    )) as [InfoRow[], unknown];

    let bad = 0;
    for (const g of GROUPS) {
      const row = finalGroups.find((r) => Number(r.id) === g.id);
      if (
        row &&
        String(row.name) === g.name &&
        Number(row.is_system) === g.isSystem
      ) {
        console.log(`  ✓ admin_group #${g.id}「${g.name}」`);
      } else {
        console.error(`  ✗ admin_group #${g.id}「${g.name}」核验失败`);
        bad++;
      }
    }
    const missingPerms = PERMISSIONS.filter(([gid, p]) => !fpSet.has(`${gid}:${p}`));
    if (missingPerms.length === 0) {
      console.log(`  ✓ admin_group_permission: ${PERMISSIONS.length}/${PERMISSIONS.length} 行就位`);
    } else {
      console.error(`  ✗ 缺少组权限：${missingPerms.map(([gid, p]) => `${gid}:${p}`).join(", ")}`);
      bad++;
    }
    console.log(`  · admin_user 白名单当前 ${Number(admins[0]?.n ?? 0)} 人（本脚本不创建白名单）`);

    await c.end();
    if (bad > 0) {
      console.error(`[backfill:admin] ${bad} 项核验失败`);
      process.exitCode = 1;
    } else {
      console.log(
        `[backfill:admin] done — 待写入 ${todo} 行 / 实际写入 ${inserted} 行；幂等可重跑（重跑 = 0 行）。`,
      );
      console.log("  下一步：npm run admin:grant -- <你的站内用户名> --super  # 授予首个超管");
    }
  } else {
    await c.end();
    console.log(`[backfill:admin] DRY-RUN — 待写入 ${todo} 行（未写入任何数据）`);
  }
}

main().catch((e: unknown) => {
  console.error("[backfill:admin] failed:", e);
  process.exitCode = 1;
});
