import type { CSSProperties } from "react";
import { dbStats } from "@/data/content";
import { Icon } from "./icons";
import type { IconName } from "./icons";

/**
 * Hero：台服结构（标语/大标题/副标题/大搜索框）
 * 背景 = 台服 hero.avif 压暗处理（同台服 home-backdrop 手法）
 * P0：白色标题 + 金色辉光 + 中心径向压暗（修复标题压在亮云层上的对比度问题）
 */
export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden">
      {/* 背景图 + 压暗层（顶部渐变加强 + 中心径向压暗，保证标题区对比度） */}
      <div className="absolute inset-0" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/cover.jpg"
          alt=""
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-linear-to-b from-abyss/45 via-abyss/55 to-abyss" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_55%_at_50%_46%,rgba(7,11,21,0.75),rgba(7,11,21,0.3)_58%,transparent_80%)]" />
        <div className="hero-glow absolute inset-0 opacity-70" />
      </div>

      <div className="relative mx-auto flex max-w-7xl flex-col items-center px-4 pb-24 pt-20 text-center md:px-6 md:pt-28">
        {/* 小标语：宽字距（P0：提亮 + 字号 11→12px） */}
        <p
          data-rise
          className="text-xs uppercase tracking-[0.35em] text-gold-soft"
        >
          你的亚特雷亚冒险指南
        </p>

        {/* 主标题：Cinzel 拉丁字 + 金色辉光（白字，不再用渐变金）
            P2：字阶 token text-hero（52→76px 流式；字重 900 / 行高 1.08 / 字距 0.03em 由 token 提供） */}
        <h1
          data-rise
          style={
            {
              "--rise-delay": "90ms",
              textShadow:
                "0 0 44px rgba(217,169,63,0.4), 0 2px 26px rgba(0,0,0,0.7)",
            } as CSSProperties
          }
          className="mt-6 font-display text-hero text-white"
        >
          AION 2
        </h1>
        <p
          data-rise
          style={{ "--rise-delay": "180ms" } as CSSProperties}
          className="mt-3 text-xl font-medium tracking-[0.2em] text-ink md:text-2xl"
        >
          永恒之塔2 · 国服资料站
        </p>

        <p
          data-rise
          style={{ "--rise-delay": "260ms" } as CSSProperties}
          className="mt-6 max-w-2xl text-sm leading-relaxed text-ink-dim md:text-base"
        >
          职业、装备、技能与地图——数据源自游戏客户端，官方溯源、实时同步。
          你的下一段冒险，从这里开始。
        </p>

        {/* 大搜索框 */}
        <div
          data-rise
          style={{ "--rise-delay": "340ms" } as CSSProperties}
          className="mt-10 flex w-full max-w-2xl items-center gap-3 rounded-full border border-line bg-abyss/70 px-5 py-4 backdrop-blur-sm transition-colors focus-within:border-gold/60"
        >
          <Icon name="search" className="h-4 w-4 shrink-0 text-ink-faint" />
          <input
            type="text"
            placeholder="搜索物品、装备、技能、副本…"
            className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-faint"
          />
          <kbd className="hidden rounded border border-line px-2 py-0.5 font-mono text-[10px] text-ink-faint sm:block">
            ⌘K
          </kbd>
        </div>

        {/* CTA：金色实心 + 幽灵按钮（aion2hub 按钮语言） */}
        <div
          data-rise
          style={{ "--rise-delay": "420ms" } as CSSProperties}
          className="mt-6 flex flex-wrap items-center justify-center gap-3"
        >
          <a
            href="#database"
            className="rounded-full bg-gold px-7 py-3 text-sm font-semibold text-abyss transition-all hover:bg-gold-soft hover:shadow-[0_10px_28px_-10px_rgba(217,169,63,0.55)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-soft focus-visible:ring-offset-2 focus-visible:ring-offset-abyss"
          >
            进入数据库
          </a>
          <a
            href="#news"
            className="rounded-full border border-gold/40 px-7 py-3 text-sm text-gold-soft transition-colors hover:border-gold/70 hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60 focus-visible:ring-offset-2 focus-visible:ring-offset-abyss"
          >
            查看封测资讯
          </a>
        </div>

        {/* 数据证明行（韩服式：图标+数字，mono 数字） */}
        <div
          data-rise
          style={{ "--rise-delay": "500ms" } as CSSProperties}
          className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-3"
        >
          {dbStats.slice(0, 4).map((s) => (
            <span
              key={s.key}
              className="flex items-center gap-2 text-xs text-ink-dim"
            >
              <Icon
                name={s.icon as IconName}
                className="h-3.5 w-3.5 text-gold-soft/80"
              />
              <span className="font-mono text-sm tabular-nums text-ink">
                {s.count.toLocaleString()}
              </span>
              {s.label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
