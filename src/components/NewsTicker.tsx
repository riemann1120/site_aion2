import { news } from "@/data/content";
import { SectionTitle } from "./SectionTitle";

const toneMap = {
  gold: "bg-gold/15 text-gold-soft border-gold/30",
  azure: "bg-azure/15 text-azure border-azure/30",
  ember: "bg-ember/15 text-ember border-ember/30",
} as const;

/** 公告区（MVP 运营口径：封测一手信息 / 数据更新 / 测试周报） */
export function NewsTicker() {
  return (
    <section id="news" className="mx-auto w-full max-w-7xl px-4 py-12 md:px-6">
      <SectionTitle
        kicker="Intel"
        title="国服情报"
        desc="封测一手信息、BUG 汇总与测试周报——同步更新，官方溯源。"
        href="#"
        cta="全部动态"
      />
      <div className="grid gap-4 md:grid-cols-3">
        {news.map((n) => (
          <a
            key={n.title}
            href="#"
            className="group flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-gold/40"
          >
            <span
              className={`w-fit rounded-full border px-2.5 py-0.5 text-[11px] ${toneMap[n.badgeTone]}`}
            >
              {n.badge}
            </span>
            <p className="text-[15px] font-medium leading-relaxed text-ink group-hover:text-gold-soft">
              {n.title}
            </p>
            <p className="mt-auto text-xs text-ink-faint">{n.meta}</p>
          </a>
        ))}
      </div>
    </section>
  );
}
