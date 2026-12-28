import { news } from "@/data/content";
import { Reveal } from "./Reveal";
import { SectionTitle } from "./SectionTitle";

const toneMap = {
  gold: "bg-gold/15 text-gold-soft border-gold/30",
  azure: "bg-azure/15 text-azure border-azure/30",
  ember: "bg-ember/15 text-ember border-ember/30",
} as const;

/**
 * 公告区（MVP 运营口径：封测一手信息 / 数据更新 / 测试周报）
 * P1：三张同款卡片 → 编辑式列表行（发丝分隔线 + hover 位移），
 *     与其它区块的卡片模板形成版式差异
 */
export function NewsTicker() {
  return (
    <section id="news" className="mx-auto w-full max-w-7xl px-4 py-4 md:px-6 md:py-6">
      <Reveal>
        <SectionTitle
          kicker="Intel"
          title="国服情报"
          desc="封测一手信息、BUG 汇总与测试周报——同步更新，官方溯源。"
          href="/events#news"
          cta="全部动态"
        />
      </Reveal>
      <div className="divide-y divide-line border-y border-line">
        {news.map((n, i) => (
          <Reveal key={n.title} delay={i * 90}>
            <a
              href="#"
              className="group flex items-center gap-4 rounded-lg px-2 py-5 transition-colors md:gap-6 md:px-3 hover:bg-surface/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
            >
              <span
                className={`w-fit shrink-0 rounded border px-2.5 py-0.5 text-[11px] ${toneMap[n.badgeTone]}`}
              >
                {n.badge}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium text-ink transition-colors group-hover:text-gold-soft">
                  {n.title}
                </p>
                <p className="mt-1 text-xs font-light text-ink-faint">
                  {n.meta}
                </p>
              </div>
              <span
                aria-hidden
                className="shrink-0 text-sm text-ink-faint transition-all duration-500 ease-out-expo group-hover:translate-x-1 group-hover:text-gold-soft"
              >
                →
              </span>
            </a>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
