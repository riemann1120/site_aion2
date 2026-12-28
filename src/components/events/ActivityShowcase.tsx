"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { ActivityPhase } from "@/lib/events/constants";
import type { ActivityView } from "@/lib/events/types";
import {
  formatCount,
  formatRemaining,
  splitParagraphs,
} from "@/lib/events/format";
import { EventsSectionHead } from "./EventsSectionHead";
import { EventDialog } from "./EventDialog";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";

const CAT_PILL =
  "inline-flex h-6 items-center rounded-full border border-line bg-surface-2/60 px-2.5 text-[11px] font-medium leading-none tracking-[0.06em] text-ink-dim";

/** 展示状态胶囊：进行中（jade）/ 即将开始（azure）/ 已结束（ink-faint） */
export function PhasePill({ phase }: { phase: ActivityPhase }) {
  if (phase === "active") {
    return (
      <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-jade/35 bg-jade/10 px-2.5 text-[11px] font-medium leading-none tracking-[0.06em] text-jade">
        <span
          aria-hidden
          className="h-1.5 w-1.5 rounded-full bg-jade motion-safe:animate-pulse"
        />
        进行中
      </span>
    );
  }
  if (phase === "upcoming") {
    return (
      <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-azure/35 bg-azure/10 px-2.5 text-[11px] font-medium leading-none tracking-[0.06em] text-azure">
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-azure" />
        即将开始
      </span>
    );
  }
  return (
    <span className="inline-flex h-6 items-center rounded-full border border-line px-2.5 text-[11px] font-medium leading-none tracking-[0.06em] text-ink-faint">
      已结束
    </span>
  );
}

const BTN_GOLD = `inline-flex h-[38px] items-center gap-2 rounded-full bg-gold px-5 text-[13px] font-semibold text-on-gold transition-all duration-300 hover:bg-gold-soft hover:shadow-[0_0_18px_var(--c-gold-glow-sm)] ${focusRing}`;
const BTN_GHOST = `inline-flex h-[38px] items-center gap-1.5 rounded-full border border-gold/40 px-4 text-[13px] text-gold-soft transition-colors hover:border-gold/70 hover:bg-gold/10 ${focusRing}`;
const LINK_CTA = `group/cta inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] text-gold-soft transition-colors hover:text-gold ${focusRing}`;

/** 箭头：hover 时由父级 group/cta 驱动右移 */
function Arrow() {
  return (
    <span
      aria-hidden
      className="inline-block transition-transform duration-300 ease-out-expo group-hover/cta:translate-x-0.5 motion-reduce:transition-none"
    >
      →
    </span>
  );
}

/** CTA：有链接走 <a>（外链新开），无链接走 <button> 打开活动说明弹窗 */
function Cta({
  label,
  href,
  variant,
  onOpen,
}: {
  label: string;
  href: string;
  variant: "gold" | "ghost" | "link";
  onOpen: () => void;
}) {
  const cls = variant === "gold" ? BTN_GOLD : variant === "ghost" ? BTN_GHOST : LINK_CTA;
  const inner = (
    <>
      {label}
      <Arrow />
    </>
  );
  if (href) {
    const external = /^https?:\/\//.test(href);
    return (
      <a
        href={href}
        className={cls}
        {...(external
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {})}
      >
        {inner}
      </a>
    );
  }
  return (
    <button type="button" onClick={onOpen} className={cls}>
      {inner}
    </button>
  );
}

/** 主推卡倒计时：首屏用服务端算好的文本（无 hydration mismatch），挂载后每 30s 刷新 */
function Countdown({ endAtMs, initial }: { endAtMs: number; initial: string }) {
  const [label, setLabel] = useState(initial);
  useEffect(() => {
    const tick = () => setLabel(formatRemaining(endAtMs - Date.now()).long);
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [endAtMs]);
  return <>{label}</>;
}

function MetaItem({
  label,
  children,
  gold = false,
}: {
  label: string;
  children: ReactNode;
  gold?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5 border-l border-line pl-3.5 first:border-l-0 first:pl-0 sm:pl-4">
      <span className="text-[10px] tracking-[0.12em] text-ink-faint">
        {label}
      </span>
      <span
        className={`whitespace-nowrap font-mono text-[13px] font-medium ${
          gold ? "text-gold-soft" : "text-ink"
        }`}
      >
        {children}
      </span>
    </div>
  );
}

/**
 * 活动区（客户端组件：主推卡倒计时 + 活动说明弹窗）。
 * 数据由服务端 DAL 注入（可序列化视图对象）。
 */
export function ActivityShowcase({
  featured,
  side,
  past,
  phaseCounts,
  featuredRemaining,
}: {
  featured: ActivityView | null;
  side: ActivityView[];
  past: ActivityView[];
  phaseCounts: { active: number; upcoming: number; ended: number };
  /** 主推卡倒计时初值（服务端渲染口径） */
  featuredRemaining: string;
}) {
  const [selected, setSelected] = useState<ActivityView | null>(null);
  const sideOffset = featured ? 2 : 1;

  return (
    <section
      id="events"
      className="mx-auto w-full max-w-7xl scroll-mt-24 px-4 pb-14 md:px-6 md:pb-[72px]"
    >
      <EventsSectionHead
        kicker="Events"
        title="本期活动"
        desc="每个赛季轮换不同的站内活动，参与即有机会获得限定外观、称号与道具奖励。"
        right={
          <div className="flex items-center gap-4 text-xs text-ink-faint">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-jade" />
              进行中
              <b className="font-mono text-[13px] font-semibold text-ink">
                {phaseCounts.active}
              </b>
            </span>
            <span aria-hidden className="h-3 w-px bg-line" />
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-azure" />
              即将开始
              <b className="font-mono text-[13px] font-semibold text-ink">
                {phaseCounts.upcoming}
              </b>
            </span>
          </div>
        }
      />

      {featured ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* ── 主推大卡：立绘 + 编辑式文案 ── */}
          <article className="relative flex min-h-[520px] overflow-hidden rounded-2xl border border-line bg-surface transition-colors duration-500 ease-out-expo hover:border-gold/50 sm:min-h-[468px] lg:col-span-7">
            {/* 淡金 / 淡蓝径向光晕（≤16%，与首页 hero-glow 同规格） */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(560px 360px at 84% 6%, color-mix(in srgb, var(--c-gold) 16%, transparent), transparent 62%), radial-gradient(420px 320px at 58% 100%, color-mix(in srgb, var(--c-azure) 9%, transparent), transparent 60%)",
              }}
            />
            {featured.coverImage && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-0 flex w-[80%] items-end justify-end sm:w-[54%]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={featured.coverImage}
                  alt=""
                  className="h-[106%] w-auto max-w-none translate-y-[5%] object-contain opacity-[0.92] sm:opacity-100"
                  style={{
                    maskImage:
                      "linear-gradient(to bottom, black 66%, transparent 100%)",
                    WebkitMaskImage:
                      "linear-gradient(to bottom, black 66%, transparent 100%)",
                  }}
                />
              </div>
            )}
            {/* 左侧渐隐（桌面）/ 底部渐隐（移动）：保证文案对比度 */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 hidden sm:block"
              style={{
                background:
                  "linear-gradient(90deg, var(--c-surface) 36%, color-mix(in srgb, var(--c-surface) 55%, transparent) 48%, transparent 60%)",
              }}
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 sm:hidden"
              style={{
                background:
                  "linear-gradient(180deg, transparent 18%, var(--c-surface) 52%)",
              }}
            />

            <div className="relative z-[2] flex w-full flex-col p-5 sm:px-7 sm:pb-6 sm:pt-[26px]">
              <div className="flex flex-wrap items-center gap-2">
                <PhasePill phase={featured.phase} />
                <span className={CAT_PILL}>{featured.categoryLabel}</span>
              </div>

              <div className="mt-auto max-w-full pt-44 sm:max-w-[58%] sm:pt-9">
                {featured.kicker && (
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-gold-soft/85">
                    {featured.kicker}
                  </p>
                )}
                <h3
                  className="mt-2.5 font-display font-bold leading-[1.22] tracking-[0.05em] text-ink"
                  style={{ fontSize: "clamp(1.65rem, 1.2rem + 1.4vw, 2.125rem)" }}
                >
                  {featured.title}
                </h3>
                <p className="mt-3 text-sm font-light leading-[1.75] text-ink-dim">
                  {featured.summary}
                </p>
                {(featured.ctaLabel || featured.secondaryLabel) && (
                  <div className="mt-5 flex flex-wrap items-center gap-3.5">
                    {featured.ctaLabel && (
                      <Cta
                        label={featured.ctaLabel}
                        href={featured.ctaHref}
                        variant="gold"
                        onOpen={() => setSelected(featured)}
                      />
                    )}
                    {featured.secondaryLabel && (
                      <Cta
                        label={featured.secondaryLabel}
                        href={featured.secondaryHref}
                        variant="ghost"
                        onOpen={() => setSelected(featured)}
                      />
                    )}
                  </div>
                )}

                <div className="mt-6 flex max-w-full flex-wrap gap-x-3.5 gap-y-3 border-t border-line pt-4 sm:gap-x-4">
                  {featured.phase === "active" && (
                    <>
                      <MetaItem label="投稿截止">{featured.endLabel}</MetaItem>
                      {featured.remainingMs > 0 && (
                        <MetaItem label="剩余" gold>
                          <Countdown
                            endAtMs={featured.endAtMs}
                            initial={featuredRemaining}
                          />
                        </MetaItem>
                      )}
                      {featured.submissionCount > 0 && (
                        <MetaItem label="已投稿">
                          {formatCount(featured.submissionCount)}
                        </MetaItem>
                      )}
                    </>
                  )}
                  {featured.phase === "upcoming" && (
                    <>
                      <MetaItem label="开启时间" gold>
                        {featured.startLabel}
                      </MetaItem>
                      <MetaItem label="截止时间">{featured.endLabel}</MetaItem>
                    </>
                  )}
                  {featured.phase === "ended" && (
                    <>
                      <MetaItem label="已结束">{featured.endLabel}</MetaItem>
                      {featured.submissionCount > 0 && (
                        <MetaItem label="参与投稿">
                          {formatCount(featured.submissionCount)}
                        </MetaItem>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </article>

          {/* ── 右侧双卡 ── */}
          {side.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1 lg:grid-rows-2">
              {side.map((a, i) => (
                <article
                  key={a.id}
                  className="group relative flex flex-col rounded-xl border border-line bg-surface px-5 pb-4 pt-5 transition-[transform,border-color] duration-500 ease-out-expo hover:-translate-y-0.5 hover:border-gold/50 sm:px-6 sm:pb-5 sm:pt-[22px] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <div className="flex items-center gap-2">
                    <PhasePill phase={a.phase} />
                    <span className={CAT_PILL}>{a.categoryLabel}</span>
                    <span
                      aria-hidden
                      className="ml-auto font-mono text-xs tracking-[0.1em] text-ink-faint"
                    >
                      {String(sideOffset + i).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-xl font-bold leading-[1.35] tracking-[0.04em] text-ink transition-colors duration-300 group-hover:text-gold-soft">
                    {a.title}
                  </h3>
                  <p className="mt-2 flex-1 text-[13.5px] font-light leading-[1.7] text-ink-dim">
                    {a.summary}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-line pt-3.5">
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="whitespace-nowrap font-mono text-xs text-ink-faint">
                        {a.phase === "active"
                          ? `截止 ${a.endLabel}`
                          : a.phase === "upcoming"
                            ? `开启 ${a.startLabel}`
                            : `已结束 ${a.endLabel}`}
                      </span>
                      {a.phase === "active" && a.remainingMs > 0 && (
                        <span className="whitespace-nowrap font-mono text-xs text-gold-soft">
                          剩余 {formatRemaining(a.remainingMs).short}
                        </span>
                      )}
                    </span>
                    {a.ctaLabel && (
                      <Cta
                        label={a.ctaLabel}
                        href={a.ctaHref}
                        variant="link"
                        onOpen={() => setSelected(a)}
                      />
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center text-sm text-ink-dim">
          本期活动正在筹备中，敬请期待。
        </div>
      )}

      {/* ── 往期回顾 ── */}
      {past.length > 0 && (
        <>
          <div className="mb-3.5 mt-10 flex items-center gap-4">
            <span className="whitespace-nowrap text-xs tracking-[0.14em] text-ink-faint">
              往期回顾
            </span>
            <span aria-hidden className="h-px flex-1 bg-line" />
            <span className="whitespace-nowrap font-mono text-[11px] text-ink-faint">
              已结束 {phaseCounts.ended}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {past.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelected(a)}
                className={`group flex flex-col gap-1.5 rounded-xl border border-line px-4 py-4 text-left transition-colors duration-300 hover:border-gold/35 hover:bg-surface/55 ${focusRing}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-medium text-ink-dim transition-colors duration-300 group-hover:text-gold-soft">
                    {a.title}
                  </span>
                  <PhasePill phase="ended" />
                </span>
                <span className="font-mono text-[11px] text-ink-faint">
                  {a.startDateLabel} – {a.endDateLabel}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* ── 活动说明弹窗 ── */}
      {selected && (
        <EventDialog
          onClose={() => setSelected(null)}
          label={`活动说明：${selected.title}`}
        >
          <div className="flex flex-wrap items-center gap-2 pr-10">
            <PhasePill phase={selected.phase} />
            <span className={CAT_PILL}>{selected.categoryLabel}</span>
          </div>
          {selected.kicker && (
            <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.18em] text-gold-soft/85">
              {selected.kicker}
            </p>
          )}
          <h3 className="mt-2 font-display text-[22px] font-bold leading-snug tracking-[0.04em] text-ink">
            {selected.title}
          </h3>
          <p className="mt-3 text-sm font-light leading-[1.75] text-ink-dim">
            {selected.summary}
          </p>

          <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-line bg-surface-2/40 p-4 sm:grid-cols-3">
            <div className="col-span-2 sm:col-span-1">
              <dt className="text-[11px] text-ink-faint">活动时间</dt>
              <dd className="mt-1 font-mono text-[12.5px] text-ink">
                {selected.startLabel} – {selected.endLabel}
              </dd>
            </div>
            {selected.reward && (
              <div>
                <dt className="text-[11px] text-ink-faint">奖励</dt>
                <dd className="mt-1 text-[13px] leading-snug text-ink">
                  {selected.reward}
                </dd>
              </div>
            )}
            {selected.submissionCount > 0 && (
              <div>
                <dt className="text-[11px] text-ink-faint">已投稿</dt>
                <dd className="mt-1 font-mono text-[13px] text-ink">
                  {formatCount(selected.submissionCount)}
                </dd>
              </div>
            )}
          </dl>

          {selected.description && (
            <div className="mt-5 space-y-3">
              {splitParagraphs(selected.description).map((p, i) => (
                <p
                  key={i}
                  className="whitespace-pre-line text-[13.5px] font-light leading-[1.8] text-ink-dim"
                >
                  {p}
                </p>
              ))}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-ink-faint">
              {selected.phase === "ended"
                ? "活动已结束，感谢关注。"
                : "站内投稿与投票功能即将开放，敬请期待。"}
            </p>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className={`inline-flex h-9 items-center justify-center rounded-full border border-gold/40 px-5 text-[13px] text-gold-soft transition-colors hover:border-gold/70 hover:bg-gold/10 ${focusRing}`}
            >
              知道了
            </button>
          </div>
        </EventDialog>
      )}
    </section>
  );
}
