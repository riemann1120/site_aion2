import Link from "next/link";
import type { ArticleMeta } from "@/data/guides/catalog";

/**
 * 索引卡片（双语，CSS 按 html[data-guides-lang] 切换）。
 * 升级卡片带等级徽章；未开放篇目（第一章 45–50）带「尚未开放」标记。
 */
export function GuideCard({ article }: { article: ArticleMeta }) {
  const href = `/${article.section}/${article.slug}`;
  return (
    <Link
      href={href}
      className="group flex h-full flex-col rounded-xl border border-line bg-surface p-5 transition-colors hover:border-gold/40 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
    >
      {article.badge && (
        <span className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-soft/80">
          <span data-lang="zh">{article.badge.zh}</span>
          <span data-lang="en">{article.badge.en}</span>
        </span>
      )}
      <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        <h3 className="font-display text-lg font-bold leading-snug text-ink">
          <span data-lang="zh">{article.title.zh}</span>
          <span data-lang="en">{article.title.en}</span>
        </h3>
        {article.unreleased && (
          <span className="inline-block whitespace-nowrap rounded-full border border-line px-2 py-0.5 text-[10px] font-medium text-ink-faint">
            <span data-lang="zh">尚未开放</span>
            <span data-lang="en">Not yet released</span>
          </span>
        )}
      </span>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-dim">
        <span data-lang="zh">{article.desc.zh}</span>
        <span data-lang="en">{article.desc.en}</span>
      </p>
      <span className="mt-4 inline-flex items-center gap-1 font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-soft/80 transition-colors group-hover:text-gold-soft">
        <span data-lang="zh">阅读指南</span>
        <span data-lang="en">Read guide</span>
        <span
          aria-hidden
          className="transition-transform group-hover:translate-x-0.5"
        >
          →
        </span>
      </span>
    </Link>
  );
}
