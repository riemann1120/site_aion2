import Link from "next/link";
import { ActivityShowcase } from "@/components/events/ActivityShowcase";
import { ReviewDecisionBar } from "@/components/admin/ReviewDecisionBar";
import { Forbidden, Pill, StatusPill, btnSmCls } from "@/components/admin/AdminUi";
import { getAdminContext, hasPermission } from "@/lib/admin/auth";
import { getActivityPreviewData } from "@/lib/events/admin-dal";
import { toActivityView } from "@/lib/events/dal";
import { formatRemaining, splitParagraphs } from "@/lib/events/format";
import { fmtCst, nowCst } from "@/lib/db/time";

export const instant = false;
export const metadata = { title: "预览 · 活动 · 后台" };

/**
 * 活动上线效果预览（全屏，不套后台壳；审核中心 iframe 与列表「预览」共用）。
 * 数据直查库（不走 "use cache"）：有 pending / 最新 rejected 修改稿时用其 payload 覆盖行数据。
 * 视觉复用公开页 ActivityShowcase + 下方展开说明全文（= 弹窗内容）。
 */
export default async function PreviewActivityPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getAdminContext();
  if (!ctx || !hasPermission(ctx, "events.view")) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <Forbidden need="查看内容" />
      </main>
    );
  }

  const { id: raw } = await params;
  const sp = await searchParams;
  const embed = sp.embed === "1";
  const id = Number(raw);
  const data = Number.isInteger(id) && id > 0 ? await getActivityPreviewData(id) : null;

  if (!data) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-ink">未找到 ID 为 {raw} 的活动（可能已被删除）。</p>
        <Link href="/admin/events" className={btnSmCls}>
          ← 返回活动管理
        </Link>
      </main>
    );
  }

  const now = nowCst();
  const view = toActivityView(data.row, now);
  const canReview = hasPermission(ctx, "events.review");
  const canEdit = hasPermission(ctx, "events.edit");
  const allowSelf = process.env.ADMIN_ALLOW_SELF_REVIEW === "1";
  const isPendingRevision =
    data.source === "revision" && data.revisionStatus === "pending" && data.revisionId !== null;
  const selfBlocked =
    isPendingRevision && data.submittedBy === ctx.userId && !allowSelf;
  const paragraphs = splitParagraphs(view.description);

  return (
    <div className="min-h-screen bg-abyss">
      {/* 预览条 */}
      <div className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-2 border-b border-gold/30 bg-abyss-deep px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-[12.5px]">
          <span className="inline-flex items-center gap-1.5 font-medium text-gold-soft">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-gold" />
            预览模式 · 未上线内容
          </span>
          <span className="hidden text-ink-faint sm:inline">审核通过后才会出现在 /events</span>
          <StatusPill status={data.row.status} />
          {data.source === "revision" && data.revisionStatus === "pending" && (
            <Pill tone="gold">修改待审</Pill>
          )}
          {data.source === "revision" && data.revisionStatus === "rejected" && (
            <Pill tone="ember">修改被驳回</Pill>
          )}
        </div>
        {!embed && (
          <div className="flex flex-wrap items-center gap-2">
            {canReview && (
              <Link href="/admin/reviews" className={btnSmCls}>
                返回审核中心
              </Link>
            )}
            {canEdit && (
              <Link href={`/admin/events/${data.row.id}`} className={btnSmCls}>
                编辑
              </Link>
            )}
            {canReview && isPendingRevision && data.revisionId !== null && (
              <ReviewDecisionBar
                revisionId={data.revisionId}
                selfBlocked={selfBlocked}
                allowSelf={allowSelf}
                isSelf={isPendingRevision && data.submittedBy === ctx.userId}
                size="sm"
              />
            )}
          </div>
        )}
      </div>

      {data.source === "revision" && data.revisionStatus === "rejected" && data.reviewNote && (
        <div className="border-b border-ember/30 bg-ember/10 px-4 py-2 text-[12.5px] text-ember">
          修改稿被驳回：{data.reviewNote}
        </div>
      )}

      <div className="mx-auto w-full max-w-7xl px-4 pt-5 md:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11.5px] text-ink-faint">
          <span>activity #{data.row.id}</span>
          <span>slug: {data.row.slug}</span>
          <span>更新于 {fmtCst(data.row.updatedAt)}</span>
          <span>
            {data.source === "revision" ? "预览内容 = 待审修改稿" : "预览内容 = 当前行数据"}
          </span>
        </div>
      </div>

      {/* 公开页同款活动区（仅该条） */}
      <ActivityShowcase
        featured={view}
        side={[]}
        past={[]}
        phaseCounts={{
          active: view.phase === "active" ? 1 : 0,
          upcoming: view.phase === "upcoming" ? 1 : 0,
          ended: view.phase === "ended" ? 1 : 0,
        }}
        featuredRemaining={formatRemaining(view.remainingMs).long}
      />

      {/* 展开：说明弹窗全文 */}
      <section className="mx-auto w-full max-w-7xl px-4 pb-16 md:px-6">
        <div className="rounded-xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">活动说明全文（弹窗内容）</h2>
            <span className="font-mono text-[11.5px] text-ink-faint">
              {view.startLabel} → {view.endLabel}
            </span>
          </div>
          <div className="mt-3 rounded-lg border border-line bg-surface-2 px-3.5 py-2.5 text-[13px] text-ink">
            <span className="text-ink-faint">奖励：</span>
            {view.reward || "—"}
          </div>
          {paragraphs.length === 0 ? (
            <p className="mt-4 text-[13px] text-ink-faint">（未填写活动说明）</p>
          ) : (
            <div className="mt-4 space-y-3">
              {paragraphs.map((p, i) => (
                <p key={i} className="text-[13.5px] leading-[1.8] text-ink-dim">
                  {p}
                </p>
              ))}
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-[12.5px]">
            <span className="text-ink-faint">按钮：</span>
            <span className="text-ink">
              {view.ctaLabel || "—"}
              <span className="ml-1 font-mono text-[11.5px] text-ink-faint">
                {view.ctaHref || "（弹窗）"}
              </span>
            </span>
            {(view.secondaryLabel || view.secondaryHref) && (
              <span className="text-ink">
                {view.secondaryLabel || "—"}
                <span className="ml-1 font-mono text-[11.5px] text-ink-faint">
                  {view.secondaryHref || "（弹窗）"}
                </span>
              </span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
