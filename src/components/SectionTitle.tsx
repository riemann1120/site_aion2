import { GoldDiamond } from "./icons";

/** 章节标题（aion2hub 风格：细线 + 金色菱形 + 宽字距英文 kicker）
 *  P1：标题放大 + 加粗，描述降为 light 字重，拉开对比
 *  P2：字阶 token text-h2（28→36px 流式）+ text-balance 平衡断行
 */
export function SectionTitle({
  kicker,
  title,
  desc,
  href,
  cta,
}: {
  kicker: string;
  title: string;
  desc?: string;
  href?: string;
  cta?: string;
}) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-6 md:mb-12">
      <div>
        <div className="flex items-center gap-3">
          <span className="h-px w-10 bg-gradient-to-r from-transparent to-gold/60" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.4em] text-gold-soft/80">
            {kicker}
          </span>
          <GoldDiamond className="h-1.5 w-1.5" />
        </div>
        <h2 className="mt-3 text-h2 text-balance tracking-wide text-ink">
          {title}
        </h2>
        {desc && (
          <p className="mt-3 text-sm font-light leading-relaxed text-ink-dim">
            {desc}
          </p>
        )}
      </div>
      {href && cta && (
        <a
          href={href}
          className="group inline-flex items-center gap-1 whitespace-nowrap text-sm text-gold-soft transition-colors hover:text-gold"
        >
          <span>{cta}</span>
          <span className="transition-transform group-hover:translate-x-0.5">
            →
          </span>
        </a>
      )}
    </div>
  );
}
