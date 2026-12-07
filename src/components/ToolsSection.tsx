import { tools } from "@/data/content";
import { Reveal } from "./Reveal";
import type { IconName } from "./icons";
import { Icon } from "./icons";
import { SectionTitle } from "./SectionTitle";

const badgeTone = {
  LIVE: "bg-jade/15 text-jade border-jade/30",
  HOT: "bg-ember/15 text-ember border-ember/30",
  NEW: "bg-azure/15 text-azure border-azure/30",
} as const;

/**
 * 工具区（aion2hub "The Arsenal / Forged for every Daeva" 口径）
 * P1：bento 布局——首卡（构筑规划器）双列宽 + 金色描边强调，末卡双列宽收尾，
 *     打破 6 张等宽卡片的清一色重复；整区改为 abyss-deep 色带
 * P2：卡名统一 text-h3；hover 时图标框描边转金 + 箭头右移；键盘焦点金环
 */
export function ToolsSection() {
  return (
    <section id="tools" className="border-y border-line/70 bg-surface/60">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-20">
        <Reveal>
          <SectionTitle
            kicker="The Arsenal"
            title="为每一位守护神锻造"
            desc="与数据解析同源的游戏数据——准确、快速、免费。"
            href="#"
            cta="全部工具"
          />
        </Reveal>
        <div className="grid gap-4 md:grid-cols-3">
          {tools.map((t, i) => {
            const feature = i === 0;
            const wide = i === tools.length - 1;
            return (
              <Reveal
                key={t.name}
                delay={i * 70}
                className={feature || wide ? "md:col-span-2" : ""}
              >
                <a
                  href="#"
                  className={`group flex h-full flex-col gap-3 rounded-xl border bg-surface-2 p-5 transition-all duration-500 ease-out-expo hover:border-gold/40 motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60 ${
                    feature
                      ? "border-gold/50 p-6"
                      : "border-line"
                  } ${wide ? "md:flex-row md:items-center md:gap-6" : ""}`}
                >
                  <div
                    className={`flex items-center justify-between ${
                      wide ? "md:shrink-0" : ""
                    }`}
                  >
                    <span
                      className={`rounded-lg border border-line bg-abyss/70 text-gold-soft transition-colors duration-300 group-hover:border-gold/50 ${
                        feature ? "h-11 w-11 p-3" : "p-2.5"
                      }`}
                    >
                      <Icon
                        name={t.icon as IconName}
                        className={feature ? "h-6 w-6" : "h-5 w-5"}
                      />
                    </span>
                    <span
                      className={`rounded border px-2.5 py-0.5 font-mono text-[10px] tracking-wider ${badgeTone[t.badge]}`}
                    >
                      {t.badge}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-h3 font-medium text-ink group-hover:text-gold-soft ${
                        feature ? "font-semibold" : ""
                      }`}
                    >
                      {t.name}
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-dim">
                      {t.desc}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-xs text-ink-faint transition-colors group-hover:text-gold-soft ${
                      wide ? "md:mt-0" : "mt-auto"
                    }`}
                  >
                    {feature ? "进入规划器" : "进入"}
                    <span
                      aria-hidden
                      className="inline-block transition-transform duration-300 ease-out-expo group-hover:translate-x-0.5 motion-reduce:transition-none"
                    >
                      {" "}
                      →
                    </span>
                  </span>
                </a>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
