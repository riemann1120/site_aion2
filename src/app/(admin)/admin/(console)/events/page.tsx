import Link from "next/link";
import { NavPath } from "@/components/NavPath";
import { ContentRowActions } from "@/components/admin/ContentRowActions";
import {
  Card,
  EmptyState,
  Forbidden,
  PageHead,
  Pill,
  StatusPill,
  Tag,
  btnGoldCls,
  btnSmCls,
  inputCls,
} from "@/components/admin/AdminUi";
import { getAdminContext, hasPermission } from "@/lib/admin/auth";
import { listActivitiesAdmin } from "@/lib/events/admin-dal";
import { activityCategoryLabel } from "@/lib/events/constants";
import { toActivityView } from "@/lib/events/dal";
import { nowCst } from "@/lib/db/time";

export const instant = false;
export const metadata = { title: "活动管理 · 后台" };

const STATUS_TABS: Array<{ key: string; label: string }> = [
  { key: "", label: "全部" },
  { key: "draft", label: "草稿" },
  { key: "pending", label: "待审核" },
  { key: "rejected", label: "已驳回" },
  { key: "published", label: "已上线" },
  { key: "archived", label: "已下线" },
];

function buildHref(q: string, status: string): string {
  const sp = new URLSearchParams();
  if (q) sp.set("q", q);
  if (status) sp.set("status", status);
  const s = sp.toString();
  return s ? `/admin/events?${s}` : "/admin/events";
}

export default async function AdminEventsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getAdminContext();
  if (!hasPermission(ctx, "events.view")) return <Forbidden need="查看内容" />;

  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const { items, counts, total } = await listActivitiesAdmin({ q, status });
  const canEdit = hasPermission(ctx, "events.edit");
  const canPublish = hasPermission(ctx, "events.publish");
  const now = nowCst();

  const tabCount = (key: string) => (key === "" ? total : (counts[key] ?? 0));

  return (
    <>
      <NavPath path="/admin/events" />
      <PageHead
        title="活动管理"
        desc="站内运营活动的草稿、审核与上线。公开页 /events 只展示「已上线」的内容；已上线内容的修改需审核通过后替换。"
        actions={
          canEdit ? (
            <Link href="/admin/events/new" className={btnGoldCls}>
              + 新建活动
            </Link>
          ) : undefined
        }
      />

      {/* 筛选条：状态 chips + 搜索 */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="按状态筛选">
          {STATUS_TABS.map((t) => {
            const on = status === t.key;
            return (
              <Link
                key={t.key || "all"}
                href={buildHref(q, t.key)}
                aria-current={on ? "true" : undefined}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] transition-colors ${
                  on
                    ? "border-gold/50 bg-gold/10 text-gold-soft"
                    : "border-line bg-surface text-ink-dim hover:border-gold/35 hover:text-ink"
                }`}
              >
                {t.label}
                <span className="font-mono text-[11px] text-ink-faint">{tabCount(t.key)}</span>
              </Link>
            );
          })}
        </div>

        <form method="get" action="/admin/events" className="flex items-center gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <div className="w-[200px] shrink-0">
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="搜索标题 / slug"
              className={inputCls}
            />
          </div>
          <button type="submit" className={`${btnSmCls} shrink-0 whitespace-nowrap`}>
            搜索
          </button>
        </form>
      </div>

      <Card>
        {items.length === 0 ? (
          <EmptyState>
            {q || status ? "没有符合条件的内容，试试清空筛选。" : "还没有活动，点击右上角「新建活动」开始。"}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line text-[12px] text-ink-faint">
                  <th className="px-4 py-2.5 font-medium">活动</th>
                  <th className="px-3 py-2.5 font-medium">分类</th>
                  <th className="px-3 py-2.5 font-medium">状态</th>
                  <th className="px-3 py-2.5 font-medium">时间窗口（UTC+8）</th>
                  <th className="px-3 py-2.5 font-medium">排序</th>
                  <th className="px-4 py-2.5 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {items.map(({ row, pendingRevisionId, rejectedRevisionId }) => {
                  const view = toActivityView(row, now);
                  const hasPendingUpdate =
                    row.status === "published" && pendingRevisionId !== null;
                  const hasRejectedUpdate =
                    row.status === "published" &&
                    pendingRevisionId === null &&
                    rejectedRevisionId !== null;
                  return (
                    <tr
                      key={row.id}
                      className="border-b border-line/70 align-top text-[13px] transition-colors last:border-b-0 hover:bg-surface-2"
                    >
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/admin/events/${row.id}`}
                            className="font-medium text-ink hover:text-gold-soft"
                          >
                            {row.title}
                          </Link>
                          {row.isFeatured === 1 && <Tag tone="gold">主推</Tag>}
                          {hasPendingUpdate && <Tag tone="gold">修改待审</Tag>}
                          {hasRejectedUpdate && <Tag tone="ember">修改被驳回</Tag>}
                        </div>
                        <div className="mt-0.5 font-mono text-[11.5px] text-ink-faint">
                          {row.slug}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-ink-dim">
                        {activityCategoryLabel(row.category)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusPill status={row.status} />
                          <Pill
                            tone={
                              view.phase === "active"
                                ? "jade"
                                : view.phase === "upcoming"
                                  ? "azure"
                                  : "faint"
                            }
                            dot={false}
                          >
                            {view.phase === "active"
                              ? "进行中"
                              : view.phase === "upcoming"
                                ? "即将开始"
                                : "已结束"}
                          </Pill>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-[12px] text-ink-dim">
                        {view.startLabel}
                        <span className="mx-1 text-ink-faint">→</span>
                        {view.endLabel}
                      </td>
                      <td className="px-3 py-3 font-mono text-[12px] text-ink-dim">
                        {row.sortOrder}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {canEdit && (
                            <Link href={`/admin/events/${row.id}`} className={btnSmCls}>
                              编辑
                            </Link>
                          )}
                          <Link
                            href={`/admin/preview/activity/${row.id}`}
                            target="_blank"
                            className={btnSmCls}
                          >
                            预览 ↗
                          </Link>
                          <ContentRowActions
                            kind="activity"
                            id={row.id}
                            status={row.status}
                            canEdit={canEdit}
                            canPublish={canPublish}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="mt-3 text-[12px] text-ink-faint">
        共 {items.length} 条{status || q ? "（筛选后）" : ""}。修改已上线内容请点「编辑」：保存后生成待审修改稿，线上保持旧版本，通过后替换。
      </p>
    </>
  );
}
