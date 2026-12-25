import Link from "next/link";
import { Footer } from "@/components/Footer";
import { GoldDiamond } from "@/components/icons";
import type { ArticleMeta, GuidesLang } from "@/data/guides/catalog";
import type { GuideBlock } from "@/lib/guides/markdown";
import { GuideContent } from "./GuideContent";
import { LangToggle } from "./LangToggle";
import { relatedFor } from "./related";

interface ArticleViewProps {
  article: ArticleMeta;
  blocks: Record<GuidesLang, GuideBlock[]>;
}

const pillCls =
  "rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink-dim transition-colors hover:border-gold/40 hover:text-ink focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";

/** 正文页外壳（服务端）：面包屑 + 语言切换 + 标题区 + 双语正文 + 相关链接 */
export function ArticleView({ article, blocks }: ArticleViewProps) {
  const sectionHref = `/${article.section}`;
  const related = relatedFor(article);
  const backLabel =
    article.section === "guides"
      ? { zh: "全部指南", en: "All Aion 2 guides" }
      : { zh: "全部升级指南", en: "All Aion 2 leveling guides" };

  return (
    <>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-6 md:px-6">
        <article>
          {/* 面包屑 + 语言切换 */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav
              aria-label="面包屑"
              className="flex min-w-0 items-center gap-1.5 text-xs text-ink-faint"
            >
              <Link
                href={sectionHref}
                className="transition-colors hover:text-gold-soft focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
              >
                <span data-lang="zh">
                  {article.section === "guides" ? "指南" : "升级"}
                </span>
                <span data-lang="en">
                  {article.section === "guides" ? "Guides" : "Leveling"}
                </span>
              </Link>
              <span aria-hidden>/</span>
              <span className="truncate text-ink-dim">
                <span data-lang="zh">{article.navLabel.zh}</span>
                <span data-lang="en">{article.navLabel.en}</span>
              </span>
            </nav>
            <LangToggle />
          </div>

          {/* 标题区 */}
          <header className="mt-7">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-gradient-to-r from-transparent to-gold/60" />
              <span className="font-display text-[11px] font-semibold uppercase tracking-[0.28em] text-gold-soft/80">
                <span data-lang="zh">{article.eyebrow.zh}</span>
                <span data-lang="en">{article.eyebrow.en}</span>
              </span>
              <GoldDiamond className="h-1.5 w-1.5" />
            </div>
            <h1 className="mt-3 font-display text-3xl font-bold leading-tight tracking-wide text-ink md:text-4xl">
              <span data-lang="zh">{article.title.zh}</span>
              <span data-lang="en" lang="en">
                {article.title.en}
              </span>
            </h1>
            <p className="mt-4 text-base font-light leading-relaxed text-ink-dim md:text-[17px]">
              <span data-lang="zh">{article.lead.zh}</span>
              <span data-lang="en" lang="en">
                {article.lead.en}
              </span>
            </p>
            <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.16em] text-ink-faint">
              <span data-lang="zh">更新于 {article.updated.zh}</span>
              <span data-lang="en" lang="en">
                Last updated: {article.updated.en}
              </span>
            </p>
          </header>

          {/* 正文（中英两套同时渲染，CSS 切换） */}
          <div className="mt-9">
            <div data-lang="zh">
              <GuideContent blocks={blocks.zh} />
            </div>
            <div data-lang="en" lang="en">
              <GuideContent blocks={blocks.en} />
            </div>
          </div>

          {/* 继续探索 */}
          <section className="mt-12 border-t border-line pt-6">
            <h2 className="font-display text-xs font-bold uppercase tracking-[0.18em] text-ink-dim">
              <span data-lang="zh">继续探索</span>
              <span data-lang="en">Keep exploring</span>
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {related.map((l) => (
                <Link key={l.href} href={l.href} className={pillCls}>
                  <span data-lang="zh">{l.label.zh}</span>
                  <span data-lang="en">{l.label.en}</span>
                </Link>
              ))}
            </div>
          </section>

          <p className="mt-10 text-sm">
            <Link
              href={sectionHref}
              className="text-gold-soft underline decoration-dotted underline-offset-2 transition-colors hover:text-gold focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
            >
              ← <span data-lang="zh">{backLabel.zh}</span>
              <span data-lang="en">{backLabel.en}</span>
            </Link>
          </p>
        </article>
      </main>
      <Footer />
    </>
  );
}
