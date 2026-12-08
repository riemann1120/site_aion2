import { timeline } from "@/data/content";
import { Reveal } from "./Reveal";
import { ScrollFade } from "./ScrollFade";
import { SectionTitle } from "./SectionTitle";

const barTone = {
  ember: "bg-ember/70",
  azure: "bg-azure/60",
  gold: "bg-gold/80",
  "gold-soft": "bg-gold-soft/70",
} as const;

/** 国服节点与赛季日历（aion2hub SCHEDULE 的 Gantt 行，按计划书排期） */
export function SeasonSection() {
  const cols = timeline.months.length;
  return (
    <section id="season" className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-20">
      <Reveal>
        <SectionTitle
          kicker="Schedule"
          title="国服节点与赛季日历"
          desc="跟随官方节奏——封测、预约、公测与赛季，一图看清。"
          href="#"
          cta="完整日历"
        />
      </Reveal>
      <Reveal delay={80}>
        <div className="relative rounded-2xl border border-line bg-surface p-5 md:p-7">
          {/* 移动端横向滑动容器：Gantt 列 min-content 超窄视口时横滑，避免撑出文档横向滚动条；
              右缘金色渐隐提示可滑动（滑到尽头自动隐去） */}
          <div className="relative">
            <div className="overflow-x-auto pb-1 [scrollbar-width:thin]">
            <div style={{ minWidth: `${140 + cols * 64}px` }}>
              {/* 月份刻度 */}
              <div
                className="grid gap-2 text-[10px] uppercase tracking-wider text-ink-faint"
                style={{ gridTemplateColumns: `140px repeat(${cols}, 1fr)` }}
              >
                <span />
                {timeline.months.map((m, i) => (
                  <span
                    key={m}
                    className={`text-center ${i > 0 ? "border-l border-line/60 pl-2" : ""}`}
                  >
                    {m}
                  </span>
                ))}
              </div>
              {/* 事件行（含竖向网格线衬底，辅助条-刻度对位） */}
              <div className="relative mt-3">
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 left-[148px] right-0"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, rgba(148,163,199,0.07) 1px, transparent 1px)",
                    backgroundSize: `calc(100% / ${cols}) 100%`,
                  }}
                />
                <div className="relative space-y-3">
                  {timeline.events.map((e) => (
                    <div
                      key={e.name}
                      className="grid items-center gap-2"
                      style={{ gridTemplateColumns: `140px repeat(${cols}, 1fr)` }}
                    >
                      <span className="truncate text-xs text-ink-dim">
                        {e.name}
                        {e.live && (
                          <span className="ml-2 rounded-full border border-ember/40 bg-ember/15 px-1.5 py-px text-[9px] text-ember">
                            进行中
                          </span>
                        )}
                      </span>
                      <div
                        className={`relative h-6 overflow-hidden rounded-md ${barTone[e.tone]}`}
                        style={{
                          // 数据为 1-based 月序：第 n 个月 = 网格列 n+1（列 1 是行标签）
                          gridColumn: `${e.start + 1} / span ${Math.min(e.span, cols - e.start + 1)}`,
                          gridRow: 1,
                        }}
                      >
                        {e.more && (
                          <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-xs text-abyss">
                            →
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            </div>
            <ScrollFade />
          </div>
          <p className="mt-5 text-[11px] text-ink-faint">
            * 时间为计划排期（示例），具体节点以国服官方公告为准。
          </p>
        </div>
      </Reveal>
    </section>
  );
}
