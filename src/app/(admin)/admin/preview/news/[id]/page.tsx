import Link from "next/link";
import { NewsSection } from "@/components/events/NewsSection";
import { ReviewDecisionBar } from "@/components/admin/ReviewDecisionBar";
import { Forbidden, Pill, StatusPill, btnSmCls } from "@/components/admin/AdminUi";
import { getAdminContext, hasPermission } from "@/lib/admin/auth";
import { getNewsPreviewData } from "@/lib/events/admin-dal";
import { toNewsView } from "@/lib/events/dal";
import { NEWS_CATEGORIES } from "@/lib/events/constants";
import { splitParagraphs } from "@/lib/events/format";
import { fmtCst, nowCst } from "@/lib/db/time";

export const instant = false;
export const metadata = { title: "预览 · 新闻 · 后台" };

/** 新闻上线效果预览（全屏，不套后台壳）：复用公开页 NewsSection + 下方展开正文全文。 */
export default async function PreviewNewsPage({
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
  const data = Number.isInteger(id) && id > 0 ? await getNewsPreviewData(id) : null;

  if (!data) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-ink">未找到 ID 为 {raw} 的新闻（可能已被删除）。</p>
        <Link href="/admin/news" className={btnSmCls}>
          ← 返回新闻管理
        </Link>
      </main>
    );
  }

  const view = toNewsView(data.row);
  const canReview = hasPermission(ctx, "events.review");
  const canEdit = hasPermission(ctx, "events.edit");
  const allowSelf = process.env.ADMIN_ALLOW_SELF_REVIEW === "1";
  const isPendingRevision =
    data.source === "revision" && data.revisionStatus === "pending" && data.revisionId !== null;
  const selfBlocked = isPendingRevision && data.submittedBy === ctx.userId && !allowSelf;
  const paragraphs = splitParagraphs(view.content);
  const categoryCounts = NEWS_CATEGORIES.map((c) => ({
    key: c.key,
    label: c.label,
    count: c.key === view.category ? 1 : 0,
  }));

  return (
    <div className="min-h-screen bg-abyss">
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
              <Link href={`/admin/news/${data.row.id}`} className={btnSmCls}>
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
          <span>news #{data.row.id}</span>
          <span>slug: {data.row.slug}</span>
          <span>更新于 {fmtCst(data.row.updatedAt)}</span>
          <span>
            {data.source === "revision" ? "预览内容 = 待审修改稿" : "预览内容 = 当前行数据"}
          </span>
          <span>（预览时间 {fmtCst(nowCst())}）</span>
        </div>
      </div>

      {/* 公开页同款新闻区（仅该条） */}
      <NewsSection news={[view]} newsTotal={1} categoryCounts={categoryCounts} />

      {/* 展开：正文全文 */}
      <section className="mx-auto w-full max-w-7xl px-4 pb-16 md:px-6">
        <div className="rounded-xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">正文全文（阅读弹窗内容）</h2>
            <span className="font-mono text-[11.5px] text-ink-faint">
              {view.dateLabel} · {view.categoryLabel} · {view.source}
            </span>
          </div>
          {paragraphs.length === 0 ? (
            <p className="mt-4 text-[13px] text-ink-faint">（未填写正文）</p>
          ) : (
            <div className="mt-4 space-y-3">
              {paragraphs.map((p, i) => (
                <p key={i} className="text-[13.5px] leading-[1.8] text-ink-dim">
                  {p}
                </p>
              ))}
            </div>
          )}
          {view.sourceUrl && (
            <p className="mt-4 border-t border-line pt-3 font-mono text-[11.5px] text-ink-faint">
              来源链接：{view.sourceUrl}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
