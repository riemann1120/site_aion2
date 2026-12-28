import Link from "next/link";
import { NavPath } from "@/components/NavPath";
import { ReviewDecisionBar } from "@/components/admin/ReviewDecisionBar";
import {
  Card,
  EmptyState,
  Forbidden,
  PageHead,
  Pill,
  StatusPill,
  Tag,
} from "@/components/admin/AdminUi";
import { getAdminContext, hasPermission } from "@/lib/admin/auth";
import {
  getRevisionDetail,
  listPendingRevisions,
  listRecentReviewed,
} from "@/lib/events/admin-dal";
import { fmtCst } from "@/lib/db/time";

export const instant = false;
export const metadata = { title: "审核中心 · 后台" };

const REVIEWED_META: Record<string, { label: string; tone: "jade" | "ember" | "dim" | "faint" }> = {
  approved: { label: "已通过", tone: "jade" },
  rejected: { label: "已驳回", tone: "ember" },
  withdrawn: { label: "已撤回", tone: "dim" },
  conflict: { label: "版本冲突", tone: "ember" },
};

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getAdminContext();
  if (!ctx || !hasPermission(ctx, "events.review")) return <Forbidden need="审核内容" />;

  const sp = await searchParams;
  const revParam = Number(typeof sp.rev === "string" ? sp.rev : "");
  const [pending, recent] = await Promise.all([
    listPendingRevisions(),
    listRecentReviewed(12),
  ]);

  const selected =
    pending.find((p) => p.id === revParam) ?? pending[0] ?? null;
  const detail = selected ? await getRevisionDetail(selected.id) : null;
  const allowSelf = process.env.ADMIN_ALLOW_SELF_REVIEW === "1";
  const selfBlocked = selected !== null && selected.submittedBy === ctx.userId && !allowSelf;

  return (
    <>
      <NavPath path="/admin/reviews" />
      <PageHead
        title="审核中心"
        desc="新建与修改走同一条审核队列：右侧实时预览「上线后的样子」，通过后立即替换公开页 /events（不重新编译站点）；驳回必须填写理由。"
      />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* 左：队列 */}
        <div className="space-y-4">
          <Card>
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <span className="text-[12.5px] font-medium text-ink">待审核</span>
              <span className="font-mono text-[12px] text-ink-faint">{pending.length}</span>
            </div>
            {pending.length === 0 ? (
              <EmptyState>暂无待审核内容</EmptyState>
            ) : (
              <ul>
                {pending.map((item) => {
                  const on = selected?.id === item.id;
                  return (
                    <li key={item.id} className="border-b border-line/70 last:border-b-0">
                      <Link
                        href={`/admin/reviews?rev=${item.id}`}
                        aria-current={on ? "true" : undefined}
                        className={`relative block px-4 py-3 transition-colors ${
                          on ? "bg-surface-2" : "hover:bg-surface-2"
                        }`}
                      >
                        {on && (
                          <span aria-hidden className="absolute bottom-2 left-0 top-2 w-0.5 rounded bg-gold" />
                        )}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Tag tone={item.action === "create" ? "gold" : undefined}>
                            {item.action === "create" ? "新建" : "修改"}
                          </Tag>
                          <Tag>{item.targetType === "activity" ? "活动" : "新闻"}</Tag>
                          {item.action === "update" && (
                            <span className="text-[11px] text-ink-faint">
                              行状态：{item.targetStatus === "published" ? "已上线" : item.targetStatus}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 truncate text-[13px] font-medium text-ink">
                          {item.title}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-ink-faint">
                          {item.submittedByName} · {fmtCst(item.submittedAt).slice(5, 16)}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <div className="border-b border-line px-4 py-2.5 text-[12.5px] font-medium text-ink">
              最近处理
            </div>
            {recent.length === 0 ? (
              <EmptyState>还没有处理记录</EmptyState>
            ) : (
              <ul>
                {recent.map((item) => {
                  const meta = REVIEWED_META[item.status] ?? { label: item.status, tone: "dim" as const };
                  return (
                    <li key={item.id} className="border-b border-line/70 px-4 py-2.5 last:border-b-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[12.5px] text-ink">{item.title}</span>
                        <Pill tone={meta.tone} dot={false}>
                          {meta.label}
                        </Pill>
                      </div>
                      <div className="mt-1 text-[11.5px] text-ink-faint">
                        {item.action === "create" ? "新建" : "修改"} · {item.submittedByName}
                        {item.reviewedAt ? ` · ${fmtCst(item.reviewedAt).slice(5, 16)}` : ""}
                      </div>
                      {item.reviewNote && (
                        <div className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-ink-dim">
                          {item.reviewNote}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        {/* 右：预览 + 操作 */}
        <div className="min-w-0">
          {selected && detail ? (
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag tone={selected.action === "create" ? "gold" : undefined}>
                      {selected.action === "create" ? "新建" : "修改"}
                    </Tag>
                    <span className="text-[14px] font-medium text-ink">{selected.title}</span>
                    <span className="font-mono text-[11.5px] text-ink-faint">
                      {selected.targetType === "activity" ? "activity" : "news"} · {selected.slug}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-ink-faint">
                    <span>提交人 {selected.submittedByName}</span>
                    <span>·</span>
                    <span>{fmtCst(selected.submittedAt)}（UTC+8）</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      行当前状态 <StatusPill status={selected.targetStatus} />
                    </span>
                  </div>
                </div>
                <ReviewDecisionBar
                  revisionId={selected.id}
                  selfBlocked={selfBlocked}
                  allowSelf={allowSelf}
                  isSelf={selected.submittedBy === ctx.userId}
                  size="sm"
                />
              </div>

              <div className="border-b border-line bg-gold/8 px-4 py-2 text-[12px] text-gold-soft">
                下方为「审核通过后」公开页的上线效果（待审内容覆盖线上版本；不会影响当前已上线内容）
              </div>
              <iframe
                key={selected.id}
                title="上线效果预览"
                src={`/admin/preview/${selected.targetType}/${selected.targetId}?embed=1`}
                className="h-[70vh] min-h-[520px] w-full bg-abyss"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-[12px] text-ink-faint">
                <span>审核通过 = 单事务应用修改稿 + 立即失效公开页缓存（updateTag）。</span>
                <Link
                  href={`/admin/preview/${selected.targetType}/${selected.targetId}`}
                  target="_blank"
                  className="text-gold-soft underline-offset-2 hover:underline"
                >
                  新窗口打开预览 ↗
                </Link>
              </div>
            </Card>
          ) : (
            <Card>
              <EmptyState>
                当前没有待审核内容。新建或修改内容并提交审核后，会出现在左侧队列中。
              </EmptyState>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
