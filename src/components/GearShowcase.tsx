import { gearShowcase, type Rarity } from "@/data/content";
import { items } from "@/data/items";
import Link from "next/link";
import { Reveal } from "./Reveal";
import { ScrollFade } from "./ScrollFade";
import { SectionTitle } from "./SectionTitle";
import { SmartImage } from "./SmartImage";

const rarityTone: Record<
  Rarity,
  { border: string; text: string; tile: string; glow: string }
> = {
  传说: {
    border: "border-gold/50",
    text: "bg-gold/15 text-gold-soft border-gold/30",
    tile: "from-gold/25 via-gold/5 to-transparent",
    glow: "shadow-[0_0_24px_rgba(217,169,63,0.18)]",
  },
  神话: {
    border: "border-violet/60",
    text: "bg-violet/20 text-[#d8b4fe] border-violet/40",
    tile: "from-violet/30 via-violet/8 to-transparent",
    glow: "shadow-[0_0_24px_rgba(181,123,232,0.22)]",
  },
  史诗: {
    border: "border-violet/50",
    text: "bg-violet/15 text-violet border-violet/30",
    tile: "from-violet/25 via-violet/5 to-transparent",
    glow: "shadow-[0_0_24px_rgba(181,123,232,0.16)]",
  },
  稀有: {
    border: "border-azure/50",
    text: "bg-azure/15 text-azure border-azure/30",
    tile: "from-azure/25 via-azure/5 to-transparent",
    glow: "shadow-[0_0_24px_rgba(88,166,232,0.16)]",
  },
};

/**
 * 装备速览（台服口径：发现你的下一件装备）
 * 图标 = 台服顶级武器图标（public/images/items/*.png，透明底）
 * 数据驱动链接：卡片带 itemId 且同 ID 词条已收录 → 卡片链接到详情页
 * P1：卡片 hover 抬升 + expo 缓动，统一动效语言
 * P2：图标接入 SmartImage 骨架屏；hover 金色顶发丝线；键盘焦点金环
 */
export function GearShowcase() {
  return (
    <section id="gear" className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-20">
      <Reveal>
        <SectionTitle
          kicker="Gear"
          title="装备速览"
          desc="发现你的下一件装备——属性、品质与获取方式，一目了然。"
          href="#"
          cta="全部物品"
        />
      </Reveal>
      <Reveal delay={80}>
        {/* relative 包裹层：承接 -mx-4 全出血，右缘金色渐隐提示可滑动（滑到尽头自动隐去） */}
        <div className="relative -mx-4">
          <div className="flex gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:thin]">
          {gearShowcase.map((g) => {
            const t = rarityTone[g.rarity];
            const entry = g.itemId
              ? items.find((i) => i.id === g.itemId)
              : undefined;
            const card = (
              <>
                {/* 图标区：品质色晕 + 武器原图（P2：SmartImage 骨架屏） */}
                <div className="relative h-28 overflow-hidden bg-surface-2">
                  <div className={`absolute inset-0 bg-gradient-to-b ${t.tile}`} />
                  <SmartImage
                    src={`/images/items/${g.icon}.png`}
                    alt={g.name}
                    wrapperClassName="relative mx-auto h-24 w-24"
                    imgClassName="h-full w-full object-contain transition-transform duration-300 group-hover:scale-110"
                  />
                </div>
                <div className="p-4">
                  <p className="line-clamp-2 h-10 text-[13px] font-medium leading-5 text-ink">
                    {g.name}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] ${t.text}`}
                    >
                      {g.rarity}
                    </span>
                    <span className="text-[11px] text-ink-faint">
                      {g.slot} · Lv.{g.level}
                    </span>
                  </div>
                  <dl className="mt-3 space-y-1 border-t border-line pt-3">
                    {g.stats.map(([k, v]) => (
                      <div
                        key={k}
                        className="flex items-center justify-between text-[11px]"
                      >
                        <dt className="text-ink-faint">{k}</dt>
                        <dd className="font-mono tabular-nums text-ink">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-3 text-[10px] text-ink-faint">
                    {entry ? (
                      <span className="text-gold-soft">
                        查看词条 #{entry.id} →
                      </span>
                    ) : (
                      g.source
                    )}
                  </p>
                </div>
              </>
            );
            const cls = `group relative w-[220px] shrink-0 overflow-hidden rounded-xl border bg-surface transition-all duration-500 ease-out-expo hover:brightness-110 motion-safe:hover:-translate-y-0.5 after:absolute after:inset-x-4 after:top-0 after:h-px after:bg-gradient-to-r after:from-transparent after:via-gold/70 after:to-transparent after:opacity-0 after:transition-opacity after:duration-500 group-hover:after:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60 ${t.border} ${t.glow}`;
            return entry ? (
              <Link key={g.name} href={`/db/item/${entry.id}`} className={cls}>
                {card}
              </Link>
            ) : (
              <a key={g.name} href="#" className={cls}>
                {card}
              </a>
            );
          })}
          </div>
          <ScrollFade />
        </div>
      </Reveal>
    </section>
  );
}
