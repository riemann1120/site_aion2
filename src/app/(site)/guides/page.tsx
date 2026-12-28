import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { GoldDiamond } from "@/components/icons";
import { GuideCard } from "@/components/guides/GuideCard";
import { LangToggle } from "@/components/guides/LangToggle";
import { GUIDES_INDEX_RELATED } from "@/components/guides/related";
import { GUIDE_ARTICLES, GUIDES_INDEX } from "@/data/guides/catalog";

export const metadata: Metadata = {
  title: "永恒之塔2 指南 · 发售日期 / 免费模式 / 配置要求 / 下载",
  description:
    "《永恒之塔2》上线指南：发售日期、上线预告片、是否免费、官方壁纸、PC 配置要求、预约与测试、下载与服务器。中英双语，随官方消息持续更新。",
};

const pillCls =
  "rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink-dim transition-colors hover:border-gold/40 hover:text-ink focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";

export default function GuidesIndexPage() {
  return (
    <>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-6 md:px-6">
        <div className="flex items-center justify-between gap-3">
          <nav
            aria-label="面包屑"
            className="flex items-center gap-1.5 text-xs text-ink-faint"
          >
            <Link
              href="/"
              className="transition-colors hover:text-gold-soft focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
            >
              <span data-lang="zh">首页</span>
              <span data-lang="en">Home</span>
            </Link>
            <span aria-hidden>/</span>
            <span className="text-ink-dim">
              <span data-lang="zh">指南</span>
              <span data-lang="en">Guides</span>
            </span>
          </nav>
          <LangToggle />
        </div>

        <div className="mx-auto max-w-3xl pb-8 pt-6 text-center md:pb-10">
          <div className="flex items-center justify-center gap-3">
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-gold/60" />
            <span className="font-display text-[11px] font-semibold uppercase tracking-[0.3em] text-gold-soft/80">
              <span data-lang="zh">{GUIDES_INDEX.eyebrow.zh}</span>
              <span data-lang="en">{GUIDES_INDEX.eyebrow.en}</span>
            </span>
            <GoldDiamond className="h-1.5 w-1.5" />
            <span className="h-px w-8 bg-gradient-to-l from-transparent to-gold/60" />
          </div>
          <h1 className="mt-4 font-display text-h2 tracking-wide text-ink">
            <span data-lang="zh">{GUIDES_INDEX.title.zh}</span>
            <span data-lang="en">{GUIDES_INDEX.title.en}</span>
          </h1>
          <p className="mt-3 text-base font-light leading-relaxed text-ink-dim">
            <span data-lang="zh">{GUIDES_INDEX.lead.zh}</span>
            <span data-lang="en" lang="en">
              {GUIDES_INDEX.lead.en}
            </span>
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {GUIDE_ARTICLES.map((a) => (
            <GuideCard key={a.slug} article={a} />
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="text-ink-faint">
            <span data-lang="zh">相关：</span>
            <span data-lang="en">Related:</span>
          </span>
          {GUIDES_INDEX_RELATED.map((l) => (
            <Link key={l.href} href={l.href} className={pillCls}>
              <span data-lang="zh">{l.label.zh}</span>
              <span data-lang="en">{l.label.en}</span>
            </Link>
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
}
