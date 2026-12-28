import { io } from "next/cache";
import { getEventsPageDataCached } from "@/lib/events/dal";
import { formatRemaining } from "@/lib/events/format";
import { GoldDiamond } from "../icons";
import { ActivityShowcase } from "./ActivityShowcase";
import { NewsSection } from "./NewsSection";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";

/**
 * 活动页内容（服务端组件，Suspense 槽内查库）。
 * 结构：刊头（赛季 + 计数锚点）→ 活动区（主推 + 双卡 + 往期）→ 新闻区（全宽明暗带）。
 */
export async function EventsContent() {
  // cacheComponents：时间窗口判定依赖 Date.now()（nowCst）→ 先 io() 退出静态壳，
  // 由 Suspense fallback 兜底（同 Next 16 blocking-prerender-current-time 指引）。
  await io();
  // 数据层缓存（"use cache" + cacheTag("events")）；后台发布走 updateTag("events") 即时失效
  const data = await getEventsPageDataCached();
  const featuredRemaining = data.featured
    ? formatRemaining(data.featured.remainingMs).long
    : "";

  return (
    <>
      {/* ── 刊头 ── */}
      <section className="mx-auto w-full max-w-7xl px-4 md:px-6">
        <div className="flex flex-col gap-6 pb-7 pt-9 md:flex-row md:items-end md:justify-between md:gap-10 md:pb-10 md:pt-14">
          <div>
            <div className="flex items-center gap-3">
              <span className="h-px w-10 bg-gradient-to-r from-transparent to-gold/60" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.4em] text-gold-soft/80">
                Events &amp; News
              </span>
              <GoldDiamond className="h-1.5 w-1.5" />
            </div>
            <h1 className="mt-3.5 font-display text-h2 font-bold tracking-[0.12em] text-ink">
              活动
            </h1>
            <p className="mt-3.5 max-w-2xl text-[15px] font-light leading-[1.75] text-ink-dim">
              站内运营活动与官方新闻的汇总页。捏脸大赛、升级攻略赛、时装秀等站内活动按期轮换，版本公告、维护通知与官方动态按时间归档。
            </p>
          </div>

          <aside
            aria-label="刊头信息"
            className="flex w-full shrink-0 flex-row items-end justify-between gap-6 border-t border-line pt-4 md:w-auto md:min-w-[236px] md:flex-col md:items-stretch md:gap-4"
          >
            <div className="flex flex-col gap-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
                Current Season
              </span>
              <span className="text-sm font-medium text-ink">
                <b className="font-semibold text-gold-soft">
                  {data.season.code}
                </b>{" "}
                · {data.season.name}
              </span>
            </div>
            <div className="flex">
              <a
                href="#events"
                className={`group flex flex-1 items-baseline gap-2 py-1 ${focusRing}`}
              >
                <span className="font-mono text-[22px] font-semibold leading-none text-ink transition-colors group-hover:text-gold-soft">
                  {String(data.activityTotal).padStart(2, "0")}
                </span>
                <span className="text-xs text-ink-faint">活动</span>
              </a>
              <a
                href="#news"
                className={`group flex flex-1 items-baseline gap-2 border-l border-line py-1 pl-[18px] ${focusRing}`}
              >
                <span className="font-mono text-[22px] font-semibold leading-none text-ink transition-colors group-hover:text-gold-soft">
                  {String(data.newsTotal).padStart(2, "0")}
                </span>
                <span className="text-xs text-ink-faint">新闻</span>
              </a>
            </div>
            {data.updatedLabel && (
              <span className="hidden font-mono text-[11px] text-ink-faint md:block">
                更新于 {data.updatedLabel}
              </span>
            )}
          </aside>
        </div>
      </section>

      {/* ── 活动区 ── */}
      <ActivityShowcase
        featured={data.featured}
        side={data.side}
        past={data.past}
        phaseCounts={data.phaseCounts}
        featuredRemaining={featuredRemaining}
      />

      {/* ── 新闻区 ── */}
      <NewsSection
        news={data.news}
        newsTotal={data.newsTotal}
        categoryCounts={data.newsCategoryCounts}
      />
    </>
  );
}
