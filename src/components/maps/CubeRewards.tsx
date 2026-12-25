import Link from "next/link";
import { Icon } from "@/components/icons";
import { items as siteItems } from "@/data/items";
import {
  RARITY_META,
  REWARD_CATEGORY_ZH,
  cubeRewardItems,
  cubeRewardsData,
  rarityBreakdown,
} from "@/data/maps/cube-rewards";

/** 站内已有词条的物品 id（命中才包链接，避免 404） */
const knownItemIds = new Set(siteItems.map((it) => String(it.id)));

/**
 * 隐藏方块奖励图鉴（服务端组件）：
 * 稀有度 chips（总池 40 种）+ 32 个 notable 卡片（图标 + 名称 + 稀有度 · 分类）。
 */
export function CubeRewards() {
  const breakdown = rarityBreakdown();
  const total = cubeRewardsData.totalItems;
  const shown = cubeRewardsData.shownItems;

  return (
    <section aria-labelledby="cube-rewards-title" className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-gold-soft/80">
            Rewards · 奖励
          </p>
          <h2
            id="cube-rewards-title"
            className="mt-2 text-h3 font-semibold tracking-wide text-ink"
          >
            方块里能开出什么？
          </h2>
        </div>
        <p className="font-mono text-[11px] text-ink-faint">
          共 {total} 种物品 · 下列展示 {shown} 种
        </p>
      </div>

      <p className="mt-2 max-w-2xl text-sm font-light leading-relaxed text-ink-dim">
        隐藏方块可开出外观、翅膀、材料与消耗品。以下为其中值得关注的 {shown}{" "}
        种；其余 {Math.max(0, total - shown)} 种为普通消耗品与材料。
      </p>

      {/* 稀有度 chips */}
      <ul className="mt-4 flex flex-wrap items-center gap-2">
        {breakdown.map(({ rarity, count }) => {
          const meta = RARITY_META[rarity] ?? RARITY_META.Common;
          return (
            <li
              key={rarity}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${meta.chip}`}
            >
              <span className="font-mono tabular-nums">{count}</span>
              <span>{meta.zh}</span>
            </li>
          );
        })}
      </ul>

      {/* 32 张奖励卡 */}
      <ul className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {cubeRewardItems.map((item) => {
          const meta = RARITY_META[item.rarity] ?? RARITY_META.Common;
          const known = knownItemIds.has(String(item.id));
          const body = (
            <>
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-surface-2 ${meta.border}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/maps/items/${encodeURIComponent(item.id)}.webp`}
                  alt=""
                  width={44}
                  height={44}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-contain"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className="line-clamp-2 break-words text-[13px] font-medium leading-snug text-ink"
                  title={item.name}
                >
                  {item.name}
                </span>
                <span className="mt-1 flex items-center gap-1.5 text-[11px]">
                  <span className={`font-medium ${meta.text}`}>{meta.zh}</span>
                  <span className="text-ink-faint" aria-hidden>
                    ·
                  </span>
                  <span className="text-ink-dim">
                    {REWARD_CATEGORY_ZH[item.category] ?? item.category}
                  </span>
                </span>
              </span>
            </>
          );
          const base =
            "flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 transition-colors";
          return (
            <li key={item.id}>
              {known ? (
                <Link
                  href={`/db/item/${item.id}`}
                  className={`${base} hover:border-gold/40 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60`}
                >
                  {body}
                </Link>
              ) : (
                <div className={base}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>

      <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-ink-faint">
        <Icon name="box" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        图标与物品名提取自 aion2hub.com（{cubeRewardsData.extractedAt}
        ）；实体名保留英文原名，国服译名待官方开放后回填。
      </p>
    </section>
  );
}
