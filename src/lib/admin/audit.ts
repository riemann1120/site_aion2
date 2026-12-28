/**
 * 后台审计日志 — admin_system.md §4.3。
 *
 * logAdminAudit() 在写操作成功后调用（best-effort：失败只打日志，不影响主流程）。
 * IP 取 getRequestMeta()（复用 lib/auth/request-meta.ts）。
 */

import { db } from "@/lib/db";
import { adminAuditLog } from "@/lib/db/schema";
import { getRequestMeta } from "@/lib/auth/request-meta";

export interface AuditInput {
  actorId: number;
  /** 形如 activity.create / revision.approve / group.permission.set */
  action: string;
  targetType?: string;
  targetId?: number | null;
  summary?: string;
  detail?: Record<string, unknown> | null;
}

export async function logAdminAudit(input: AuditInput): Promise<void> {
  try {
    let ip: string | null = null;
    try {
      ip = (await getRequestMeta()).ip ?? null;
    } catch {
      /* 非请求上下文（脚本/CLI）无 headers：忽略 */
    }
    await db.insert(adminAuditLog).values({
      actorId: input.actorId,
      action: input.action.slice(0, 48),
      targetType: (input.targetType ?? "").slice(0, 24),
      targetId: input.targetId ?? null,
      summary: (input.summary ?? "").slice(0, 255),
      detail: input.detail ?? null,
      ip: ip ? ip.slice(0, 45) : null,
    });
  } catch (e) {
    console.error("[admin/audit] log failed:", e);
  }
}
