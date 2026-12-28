/**
 * 后台白名单 CLI（救急用；日常在 /admin/system/admins 操作）— admin_system.md §4.3。
 *
 * 用法：
 *   npm run admin:grant -- <username> [--super] [--group=2,3|内容编辑,审核员] [--title=岗位] [--dry-run]
 *   npm run admin:revoke -- <username> [--dry-run]
 *
 * 约定：
 *   - <username> 精确匹配 user_info.username（大小写按库排序规则）；
 *   - 只接受 status='active' 的站内用户；
 *   - --super 等价于加入超级管理员组（id=1，恒全部权限）；
 *   - 幂等：重复授权仅刷新状态/岗位并补齐组，不重复插成员；
 *   - 每次执行写 admin_audit_log（actor_id = 0 表示 CLI）。
 */

import { eq } from "drizzle-orm";
import { db, closePool } from "../src/lib/db";
import {
  adminAuditLog,
  adminGroup,
  adminGroupMember,
  adminUser,
  userInfo,
} from "../src/lib/db/schema";
import { nowCst } from "../src/lib/db/time";
import { SUPER_GROUP_ID } from "../src/lib/admin/permissions";

interface Args {
  username: string;
  revoke: boolean;
  superAdmin: boolean;
  groups: string[];
  title: string;
  dryRun: boolean;
}

function parseArgs(argv: string[]): Args {
  const out: Args = {
    username: "",
    revoke: false,
    superAdmin: false,
    groups: [],
    title: "",
    dryRun: false,
  };
  for (const a of argv) {
    if (a === "--revoke") out.revoke = true;
    else if (a === "--super") out.superAdmin = true;
    else if (a === "--dry-run") out.dryRun = true;
    else if (a.startsWith("--group=")) {
      out.groups.push(
        ...a
          .slice("--group=".length)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      );
    } else if (a.startsWith("--title=")) out.title = a.slice("--title=".length).trim();
    else if (!a.startsWith("--") && !out.username) out.username = a.trim();
  }
  return out;
}

function usage(): void {
  console.log(
    [
      "用法：",
      "  npm run admin:grant -- <username> [--super] [--group=2,3|内容编辑,审核员] [--title=岗位] [--dry-run]",
      "  npm run admin:revoke -- <username> [--dry-run]",
    ].join("\n"),
  );
}

async function resolveGroups(tokens: string[]): Promise<Array<{ id: number; name: string }>> {
  if (tokens.length === 0) return [];
  const all = await db.select({ id: adminGroup.id, name: adminGroup.name }).from(adminGroup);
  const out: Array<{ id: number; name: string }> = [];
  for (const t of tokens) {
    const asId = Number(t);
    const hit = Number.isInteger(asId)
      ? all.find((g) => g.id === asId)
      : all.find((g) => g.name === t);
    if (!hit) throw new Error(`用户组不存在：「${t}」（可用：${all.map((g) => `${g.id}=${g.name}`).join("，")}）`);
    if (!out.some((g) => g.id === hit.id)) out.push(hit);
  }
  return out;
}

async function writeAudit(
  action: string,
  targetId: number,
  summary: string,
): Promise<void> {
  try {
    await db.insert(adminAuditLog).values({
      actorId: 0,
      action,
      targetType: "admin",
      targetId,
      summary: summary.slice(0, 255),
      detail: { source: "cli" },
      ip: null,
    });
  } catch (e) {
    console.error("[admin:cli] 写审计日志失败（不影响授权结果）：", e);
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (!args.username) {
    usage();
    process.exitCode = 1;
    return;
  }

  const [user] = await db
    .select({ id: userInfo.id, username: userInfo.username, status: userInfo.status })
    .from(userInfo)
    .where(eq(userInfo.username, args.username))
    .limit(1);
  if (!user) throw new Error(`未找到站内用户「${args.username}」（需精确匹配用户名）`);

  const now = nowCst();

  if (args.revoke) {
    const [row] = await db
      .select()
      .from(adminUser)
      .where(eq(adminUser.userId, user.id))
      .limit(1);
    if (!row) {
      console.log(`[admin:revoke] 「${user.username}」不在后台白名单中，无需处理。`);
      return;
    }
    if (args.dryRun) {
      console.log(`[admin:revoke] dry-run：将移除白名单「${user.username}」（userId=${user.id}）及其全部组关系。`);
      return;
    }
    await db.delete(adminUser).where(eq(adminUser.userId, user.id));
    await writeAudit("admin.revoke", user.id, `CLI 移出后台白名单「${user.username}」`);
    console.log(`[admin:revoke] 已移出白名单：「${user.username}」（userId=${user.id}）`);
    return;
  }

  if (user.status !== "active") {
    throw new Error(`用户「${user.username}」状态为 ${user.status}，不能加入后台白名单`);
  }

  const groupTokens = [...args.groups];
  if (args.superAdmin) groupTokens.push(String(SUPER_GROUP_ID));
  const groups = await resolveGroups(groupTokens);

  if (args.dryRun) {
    console.log(
      `[admin:grant] dry-run：「${user.username}」（userId=${user.id}）→ 组 [${groups.map((g) => `${g.id}:${g.name}`).join(", ") || "无"}]，岗位「${args.title}」`,
    );
    return;
  }

  await db.transaction(async (tx) => {
    await tx
      .insert(adminUser)
      .values({
        userId: user.id,
        title: args.title,
        status: "active",
        grantedBy: null,
        createdAt: now,
        updatedAt: now,
      })
      .onDuplicateKeyUpdate({
        set: { status: "active", title: args.title, updatedAt: now },
      });
    for (const g of groups) {
      await tx
        .insert(adminGroupMember)
        .values({ groupId: g.id, userId: user.id, addedBy: null, createdAt: now })
        .onDuplicateKeyUpdate({ set: { groupId: g.id } });
    }
  });

  // 回读核验
  const [check] = await db
    .select({ status: adminUser.status, title: adminUser.title })
    .from(adminUser)
    .where(eq(adminUser.userId, user.id))
    .limit(1);
  const memberRows = await db
    .select({ groupId: adminGroupMember.groupId })
    .from(adminGroupMember)
    .where(eq(adminGroupMember.userId, user.id));
  const memberIds = new Set(memberRows.map((m) => m.groupId));
  const allGroups = await db.select({ id: adminGroup.id, name: adminGroup.name }).from(adminGroup);
  const memberNames = allGroups.filter((g) => memberIds.has(g.id)).map((g) => `${g.id}:${g.name}`);
  console.log(
    `[admin:grant] 已授权：「${user.username}」（userId=${user.id}）状态=${check?.status} 岗位="${check?.title ?? ""}" 当前组=[${memberNames.join(", ") || "无"}]`,
  );
  await writeAudit(
    "admin.grant",
    user.id,
    `CLI 加入后台白名单「${user.username}」${groups.length ? `（组 ${groups.map((g) => g.name).join("、")}）` : ""}`,
  );
}

main()
  .catch((e: unknown) => {
    console.error("[admin:cli] failed:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
