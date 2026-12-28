import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { GoldDiamond } from "@/components/icons";
import { GuideCard } from "@/components/guides/GuideCard";
import { LangToggle } from "@/components/guides/LangToggle";
import { LEVELING_INDEX_RELATED } from "@/components/guides/related";
import {
  LEVELING_ARTICLES,
  LEVELING_INDEX,
  type LevelingFaction,
} from "@/data/guides/catalog";

export const metadata: Metadata = {
  title: "永恒之塔2 升级指南（1–50）· 天族 / 魔族 · 克拉奥洞穴",
  description:
    "《永恒之塔2》1–50 级升级攻略：天族与魔族各等级段主线任务清单、藏身处与要塞、装备强化、克拉奥洞穴战力门槛，以及第一章贝尔特伦 / 莫尔海姆 45–50 级内容。中英双语。",
};

const pillCls =
  "rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink-dim transition-colors hover:border-gold/40 hover:text-ink focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";

const FACTION_STYLE: Record<LevelingFaction, string> = {
  elyos: "text-gold-soft",
  asmodian: "text-ember",
};

export default function LevelingIndexPage() {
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
              <span data-lang="zh">升级</span>
              <span data-lang="en">Leveling</span>
            </span>
          </nav>
          <LangToggle />
        </div>

        <div className="mx-auto max-w-3xl pb-8 pt-6 text-center md:pb-10">
          <div className="flex items-center justify-center gap-3">
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-gold/60" />
            <span className="font-display text-[11px] font-semibold uppercase tracking-[0.3em] text-gold-soft/80">
              <span data-lang="zh">{LEVELING_INDEX.eyebrow.zh}</span>
              <span data-lang="en">{LEVELING_INDEX.eyebrow.en}</span>
            </span>
            <GoldDiamond className="h-1.5 w-1.5" />
            <span className="h-px w-8 bg-gradient-to-l from-transparent to-gold/60" />
          </div>
          <h1 className="mt-4 font-display text-h2 tracking-wide text-ink">
            <span data-lang="zh">{LEVELING_INDEX.title.zh}</span>
            <span data-lang="en">{LEVELING_INDEX.title.en}</span>
          </h1>
          <p className="mt-3 text-base font-light leading-relaxed text-ink-dim">
            <span data-lang="zh">{LEVELING_INDEX.lead.zh}</span>
            <span data-lang="en" lang="en">
              {LEVELING_INDEX.lead.en}
            </span>
          </p>
        </div>

        <div className="space-y-10">
          {LEVELING_INDEX.groups.map((g) => {
            const list = LEVELING_ARTICLES.filter(
              (a) => a.faction === g.faction,
            );
            return (
              <section key={g.faction} aria-labelledby={`faction-${g.faction}`}>
                <div className="mb-4">
                  <h2
                    id={`faction-${g.faction}`}
                    className={`font-display text-2xl font-bold tracking-wide ${FACTION_STYLE[g.faction]}`}
                  >
                    <span data-lang="zh">{g.title.zh}</span>
                    <span data-lang="en">{g.title.en}</span>
                  </h2>
                  <p className="mt-1 text-sm text-ink-dim">
                    <span data-lang="zh">{g.desc.zh}</span>
                    <span data-lang="en">{g.desc.en}</span>
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {list.map((a) => (
                    <GuideCard key={a.slug} article={a} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="text-ink-faint">
            <span data-lang="zh">相关：</span>
            <span data-lang="en">Related:</span>
          </span>
          {LEVELING_INDEX_RELATED.map((l) => (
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
