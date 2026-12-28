"use client";

import { useState } from "react";
import type { NewsCategoryCount, NewsView } from "@/lib/events/types";
import { splitParagraphs } from "@/lib/events/format";
import { EventsSectionHead } from "./EventsSectionHead";
import { EventDialog } from "./EventDialog";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";

const TAG_BASE =
  "inline-flex h-[22px] items-center whitespace-nowrap rounded border px-2 text-[11px] font-medium leading-none tracking-[0.04em]";

/** 新闻分类 → 徽章色调（公告 gold / 版本 azure / 赛事 jade / 社区中性） */
const TAG_TONE: Record<string, string> = {
  announcement: "border-gold/35 bg-gold/10 text-gold-soft",
  update: "border-azure/35 bg-azure/10 text-azure",
  event: "border-jade/35 bg-jade/10 text-jade",
  community: "border-line text-ink-dim",
};

function tagCls(category: string): string {
  return `${TAG_BASE} ${TAG_TONE[category] ?? TAG_TONE.community}`;
}

/** 置顶金标 */
function PinBadge() {
  return (
    <span className="inline-flex h-[22px] items-center rounded bg-gold px-2 text-[11px] font-semibold leading-none tracking-[0.06em] text-on-gold">
      置顶
    </span>
  );
}

/**
 * 新闻区（客户端组件：分类筛选 + 正文阅读弹窗）。
 * 视觉上是全宽明暗交替带（bg-abyss-deep + border-y），与活动区卡片形态区分：
 * 置顶横向大卡 + 编辑式日期列表行。
 */
export function NewsSection({
  news,
  newsTotal,
  categoryCounts,
}: {
  news: NewsView[];
  newsTotal: number;
  categoryCounts: NewsCategoryCount[];
}) {
  const [filter, setFilter] = useState<string>("all");
  const [selected, setSelected] = useState<NewsView | null>(null);

  const visible =
    filter === "all" ? news : news.filter((n) => n.category === filter);
  const pinned = visible.find((n) => n.isPinned) ?? null;
  const rows = visible.filter((n) => n !== pinned);

  return (
    <section
      id="news"
      className="scroll-mt-24 border-y border-line bg-abyss-deep py-12 md:py-16 md:pb-[72px]"
    >
      <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
        <EventsSectionHead
          kicker="Newsroom"
          title="官方新闻"
          desc="版本公告、维护通知与官方动态，按发布时间倒序整理，注明分类与日期。"
          right={
            <span className="whitespace-nowrap font-mono text-xs text-ink-faint">
              共 {newsTotal} 条
            </span>
          }
        />

        {/* 分类筛选（客户端即时过滤） */}
        <div
          role="group"
          aria-label="新闻分类"
          className="mb-5 flex flex-wrap items-center gap-2 md:mb-6"
        >
          <button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
            className={`inline-flex h-[30px] items-center gap-1.5 rounded-full border px-3.5 text-[12.5px] transition-colors ${focusRing} ${
              filter === "all"
                ? "border-gold/55 bg-gold/10 font-medium text-gold-soft"
                : "border-line text-ink-dim hover:border-gold/40 hover:text-ink"
            }`}
          >
            全部
            <span
              className={`font-mono text-[11px] ${
                filter === "all" ? "text-gold-soft/75" : "text-ink-faint"
              }`}
            >
              {newsTotal}
            </span>
          </button>
          {categoryCounts.map((c) => {
            const active = filter === c.key;
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(c.key)}
                className={`inline-flex h-[30px] items-center gap-1.5 rounded-full border px-3.5 text-[12.5px] transition-colors ${focusRing} ${
                  active
                    ? "border-gold/55 bg-gold/10 font-medium text-gold-soft"
                    : "border-line text-ink-dim hover:border-gold/40 hover:text-ink"
                }`}
              >
                {c.label}
                <span
                  className={`font-mono text-[11px] ${
                    active ? "text-gold-soft/75" : "text-ink-faint"
                  }`}
                >
                  {c.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* 置顶新闻：横向大卡 */}
        {pinned && (
          <button
            type="button"
            onClick={() => setSelected(pinned)}
            className={`group grid w-full overflow-hidden rounded-2xl border border-line bg-surface text-left transition-colors duration-500 ease-out-expo hover:border-gold/45 md:grid-cols-[300px_1fr] ${focusRing}`}
          >
            {pinned.coverImage && (
              <span className="relative block h-[170px] max-h-[190px] overflow-hidden bg-surface-2 md:h-auto md:max-h-none md:min-h-[208px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pinned.coverImage}
                  alt={pinned.coverAlt}
                  className="absolute inset-0 h-full w-full object-cover object-[50%_42%] transition-transform duration-700 ease-out-expo group-hover:scale-[1.035] motion-reduce:transition-none"
                />
                <span
                  aria-hidden
                  className="absolute inset-0 hidden bg-[linear-gradient(90deg,transparent_60%,var(--c-surface))] md:block"
                />
                <span
                  aria-hidden
                  className="absolute inset-0 bg-[linear-gradient(180deg,transparent_55%,var(--c-surface))] md:hidden"
                />
              </span>
            )}
            <span className="flex min-w-0 flex-col p-5 md:px-7 md:pb-[22px] md:pt-6">
              <span className="flex flex-wrap items-center gap-2.5">
                <PinBadge />
                <span className={tagCls(pinned.category)}>
                  {pinned.categoryLabel}
                </span>
                <span className="font-mono text-xs text-ink-faint md:ml-auto">
                  {pinned.dateLabel}
                </span>
              </span>
              <span
                className="mt-3.5 font-display font-bold leading-[1.4] tracking-[0.03em] text-ink transition-colors duration-300 group-hover:text-gold-soft"
                style={{
                  fontSize: "clamp(1.15rem, 1rem + 0.6vw, 1.4rem)",
                }}
              >
                {pinned.title}
              </span>
              <span className="mt-2.5 line-clamp-2 flex-1 text-sm font-light leading-[1.75] text-ink-dim">
                {pinned.excerpt}
              </span>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] text-gold-soft">
                阅读全文
                <span
                  aria-hidden
                  className="inline-block transition-transform duration-300 ease-out-expo group-hover:translate-x-0.5 motion-reduce:transition-none"
                >
                  →
                </span>
              </span>
            </span>
          </button>
        )}

        {/* 新闻列表行（编辑式列表） */}
        {rows.length > 0 && (
          <div className="mt-5 border-t border-line">
            {rows.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setSelected(n)}
                className={`group grid w-full grid-cols-1 items-start gap-3 border-b border-line px-2 py-4 text-left transition-colors hover:bg-surface/45 sm:grid-cols-[76px_1fr_auto] sm:gap-5 sm:px-3.5 sm:py-5 ${focusRing}`}
              >
                <span className="flex items-baseline gap-2 sm:flex-col sm:gap-0.5 sm:pt-0.5">
                  <span className="font-mono text-[15px] font-semibold leading-none text-ink transition-colors duration-300 group-hover:text-gold-soft sm:text-2xl">
                    {n.day}
                  </span>
                  <span className="font-mono text-[11px] text-ink-faint">
                    {n.yearMonth}
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className={tagCls(n.category)}>{n.categoryLabel}</span>
                    <span className="text-base font-semibold leading-[1.45] text-ink transition-colors duration-300 group-hover:text-gold-soft">
                      {n.title}
                    </span>
                  </span>
                  <span className="mt-1.5 line-clamp-1 block text-[13.5px] font-light leading-[1.65] text-ink-dim">
                    {n.excerpt}
                  </span>
                </span>
                <span
                  aria-hidden
                  className="hidden self-center text-[15px] text-ink-faint transition-all duration-500 ease-out-expo group-hover:translate-x-1 group-hover:text-gold-soft sm:inline-block motion-reduce:transition-none"
                >
                  →
                </span>
              </button>
            ))}
          </div>
        )}

        {visible.length === 0 && (
          <div className="mt-5 rounded-2xl border border-line bg-surface px-6 py-12 text-center text-sm text-ink-dim">
            该分类下暂无新闻。
          </div>
        )}

        <div className="mt-7 flex items-center justify-between gap-4">
          <span className="font-mono text-xs text-ink-faint">
            已显示 {visible.length} / {newsTotal} 条
          </span>
        </div>
      </div>

      {/* 新闻正文弹窗（详情页后续接入；当前用阅读弹窗承接全文） */}
      {selected && (
        <EventDialog
          onClose={() => setSelected(null)}
          label={`新闻：${selected.title}`}
        >
          <div className="flex flex-wrap items-center gap-2.5 pr-10">
            {selected.isPinned && <PinBadge />}
            <span className={tagCls(selected.category)}>
              {selected.categoryLabel}
            </span>
            <span className="font-mono text-xs text-ink-faint">
              {selected.dateLabel}
            </span>
          </div>
          <h3 className="mt-4 font-display text-[22px] font-bold leading-[1.4] tracking-[0.03em] text-ink">
            {selected.title}
          </h3>
          {selected.source && (
            <p className="mt-2 text-xs text-ink-faint">
              来源：{selected.source}
            </p>
          )}

          <div className="mt-5 space-y-3">
            {splitParagraphs(selected.content || selected.excerpt).map(
              (p, i) => (
                <p
                  key={i}
                  className="whitespace-pre-line text-[13.5px] font-light leading-[1.85] text-ink-dim"
                >
                  {p}
                </p>
              ),
            )}
          </div>

          {selected.sourceUrl && (
            <a
              href={selected.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`mt-5 inline-flex items-center gap-1.5 text-[13px] text-gold-soft transition-colors hover:text-gold ${focusRing}`}
            >
              查看官方原文 <span aria-hidden>→</span>
            </a>
          )}

          <div className="mt-6 flex justify-end border-t border-line pt-4">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className={`inline-flex h-9 items-center justify-center rounded-full border border-gold/40 px-5 text-[13px] text-gold-soft transition-colors hover:border-gold/70 hover:bg-gold/10 ${focusRing}`}
            >
              关闭
            </button>
          </div>
        </EventDialog>
      )}
    </section>
  );
}
