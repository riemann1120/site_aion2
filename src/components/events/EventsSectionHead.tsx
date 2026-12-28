import type { ReactNode } from "react";
import { GoldDiamond } from "../icons";

/**
 * 活动页区块头部（kicker + 标题 + 说明 + 右侧摘要槽）。
 * 与首页 SectionTitle 同视觉语言（金色细线 + 菱形 + 宽字距英文 kicker），
 * 字号按页面层级降一档（h1 在刊头，区块标题 24px）。
 */
export function EventsSectionHead({
  kicker,
  title,
  desc,
  right,
}: {
  kicker: string;
  title: string;
  desc?: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col items-start gap-3 md:mb-7 md:flex-row md:items-end md:justify-between md:gap-6">
      <div>
        <div className="flex items-center gap-3">
          <span className="h-px w-10 bg-gradient-to-r from-transparent to-gold/60" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.4em] text-gold-soft/80">
            {kicker}
          </span>
          <GoldDiamond className="h-1.5 w-1.5" />
        </div>
        <h2 className="mt-3 font-display text-2xl font-bold leading-[1.3] tracking-[0.08em] text-ink">
          {title}
        </h2>
        {desc && (
          <p className="mt-2 text-sm font-light leading-[1.7] text-ink-dim">
            {desc}
          </p>
        )}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}
