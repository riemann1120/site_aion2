import { tools } from "@/data/content";
import type { IconName } from "./icons";
import { Icon } from "./icons";
import { SectionTitle } from "./SectionTitle";

const badgeTone = {
  LIVE: "bg-jade/15 text-jade border-jade/30",
  HOT: "bg-ember/15 text-ember border-ember/30",
  NEW: "bg-azure/15 text-azure border-azure/30",
} as const;

/** 工具区（aion2hub "The Arsenal / Forged for every Daeva" 口径） */
export function ToolsSection() {
  return (
    <section id="tools" className="mx-auto w-full max-w-7xl px-4 py-12 md:px-6">
      <SectionTitle
        kicker="The Arsenal"
        title="为每一位守护神锻造"
        desc="与数据解析同源的游戏数据——准确、快速、免费。"
        href="#"
        cta="全部工具"
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {tools.map((t) => (
          <a
            key={t.name}
            href="#"
            className="group flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-gold/40"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-xl border border-line bg-surface-2 p-2.5 text-gold-soft">
                <Icon name={t.icon as IconName} className="h-5 w-5" />
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-wider ${badgeTone[t.badge]}`}
              >
                {t.badge}
              </span>
            </div>
            <p className="font-medium text-ink group-hover:text-gold-soft">
              {t.name}
            </p>
            <p className="text-[13px] leading-relaxed text-ink-dim">{t.desc}</p>
            <span className="mt-auto text-xs text-ink-faint transition-colors group-hover:text-gold-soft">
              进入 →
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
