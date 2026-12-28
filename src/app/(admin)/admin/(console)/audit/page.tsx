import Link from "next/link";
import { NavPath } from "@/components/NavPath";
import {
  Card,
  EmptyState,
  Forbidden,
  PageHead,
  Tag,
  btnSmCls,
  inputCls,
} from "@/components/admin/AdminUi";
import { getAdminContext, hasPermission } from "@/lib/admin/auth";
import { listAuditActions, listAuditLogs } from "@/lib/events/admin-dal";
import { fmtCst } from "@/lib/db/time";

export const instant = false;
export const metadata = { title: "审计日志 · 后台" };

function buildHref(action: string, actorId: string, page: number): string {
  const sp = new URLSearchParams();
  if (action) sp.set("action", action);
  if (actorId) sp.set("actorId", actorId);
  if (page > 1) sp.set("page", String(page));
  const s = sp.toString();
  return s ? `/admin/audit?${s}` : "/admin/audit";
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getAdminContext();
  if (!hasPermission(ctx, "system.audit")) return <Forbidden need="审计日志" />;

  const sp = await searchParams;
  const action = typeof sp.action === "string" ? sp.action : "";
  const actorRaw = typeof sp.actorId === "string" ? sp.actorId : "";
  const actorId = Number(actorRaw);
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : "1") || 1);

  const [data, actions] = await Promise.all([
    listAuditLogs({
      action: action || undefined,
      actorId: Number.isInteger(actorId) && actorId > 0 ? actorId : undefined,
      page,
      pageSize: 30,
    }),
    listAuditActions(),
  ]);
  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <>
      <NavPath path="/admin/audit" />
      <PageHead
        title="审计日志"
        desc="所有后台写操作（内容保存 / 提交 / 审核 / 上线 / 下线 / 删除、白名单与用户组变更）逐条留痕：操作人、动作、对象、摘要、IP。"
      />

      <form method="get" action="/admin/audit" className="mb-4 flex flex-wrap items-end gap-2">
        <div>
          <label className="mb-1 block text-[11.5px] text-ink-faint">动作</label>
          <select name="action" defaultValue={action} className={`${inputCls} w-[200px]`}>
            <option value="">全部动作</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11.5px] text-ink-faint">操作人 ID</label>
          <input
            type="number"
            name="actorId"
            defaultValue={actorRaw}
            min={1}
            placeholder="userId"
            className={`${inputCls} w-[130px]`}
          />
        </div>
        <button type="submit" className={btnSmCls}>
          筛选
        </button>
        {(action || actorRaw) && (
          <Link href="/admin/audit" className={btnSmCls}>
            清空
          </Link>
        )}
      </form>

      <Card>
        {data.items.length === 0 ? (
          <EmptyState>暂无审计记录{action || actorRaw ? "（当前筛选条件下）" : ""}</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line text-[12px] text-ink-faint">
                  <th className="px-4 py-2.5 font-medium">时间（UTC+8）</th>
                  <th className="px-3 py-2.5 font-medium">操作人</th>
                  <th className="px-3 py-2.5 font-medium">动作</th>
                  <th className="px-3 py-2.5 font-medium">对象</th>
                  <th className="px-3 py-2.5 font-medium">摘要</th>
                  <th className="px-4 py-2.5 font-medium">IP</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-line/70 align-top text-[12.5px] last:border-b-0 hover:bg-surface-2"
                  >
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11.5px] text-ink-dim">
                      {fmtCst(r.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-ink">
                      {r.actorName}
                      <span className="ml-1 font-mono text-[11px] text-ink-faint">#{r.actorId}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <Tag>{r.action}</Tag>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11.5px] text-ink-dim">
                      {r.targetType || "—"}
                      {r.targetId !== null ? ` #${r.targetId}` : ""}
                    </td>
                    <td className="px-3 py-2.5 text-ink-dim">{r.summary || "—"}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11.5px] text-ink-faint">
                      {r.ip ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-faint">
        <span>
          共 {data.total} 条 · 第 {data.page} / {totalPages} 页
        </span>
        <div className="flex items-center gap-1.5">
          {data.page > 1 && (
            <Link href={buildHref(action, actorRaw, data.page - 1)} className={btnSmCls}>
              ← 上一页
            </Link>
          )}
          {data.page < totalPages && (
            <Link href={buildHref(action, actorRaw, data.page + 1)} className={btnSmCls}>
              下一页 →
            </Link>
          )}
        </div>
      </div>
    </>
  );
}
