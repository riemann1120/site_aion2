import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { GoldDiamond, Icon } from "@/components/icons";
import { CubeRewards } from "@/components/maps/CubeRewards";
import { FACTIONS, MAP_META, mapManifest } from "@/data/maps/meta";
import { cubeRewardsData } from "@/data/maps/cube-rewards";

export const metadata: Metadata = {
  title: "隐藏方块位置 · 地图",
  description:
    "《永恒之塔2》全地图 172 个隐藏方块（Hidden Cubes）位置：Verteron 102、Altgard 69、Chaotic Middle Reshanta 1；附奖励物品图鉴（40 种，含史诗/传说/稀有/特殊）与常见问题。",
};

const FAQ: { q: string; a: string }[] = [
  {
    q: "一共有多少个隐藏方块？",
    a: "已开放区域共 172 个隐藏方块：Verteron 102 个、Altgard 69 个、Chaotic Middle Reshanta 1 个。Eltnen 与 Morheim（韩台服数据，国服/国际服尚未开放）另有各 26 个，暂不计入本页口径，但在世界地图中仍可查看。",
  },
  {
    q: "隐藏方块在哪里找？",
    a: "点击上方任意区域卡进入交互地图，地图会自动切换为「仅显示隐藏方块」（?show=hiddenCube）。紫色方块图标即为方块位置；可放大查看精确坐标，并打开「区域边界」辅助定位。",
  },
  {
    q: "能追踪收集进度吗？",
    a: "能。在交互地图中点击任意隐藏方块，在弹窗里点「标记完成」即可勾选；进度按地图分别保存在本机浏览器（localStorage），刷新或关闭页面不会丢失。侧栏可查看完成度、切换「显示已完成」或一键清除记录。",
  },
  {
    q: "隐藏方块能开出什么？",
    a: "共 40 种物品：史诗 2 种、传说 18 种、稀有 1 种、特殊 11 种、普通 8 种，涵盖外观（皮肤）、翅膀、材料与消耗品。详见上方奖励图鉴。",
  },
];

export default function HiddenCubesPage() {
  const zones = mapManifest.cubeZones;
  const totalCubes = mapManifest.totals.hiddenCubes;

  return (
    <>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-6 md:px-6">
        {/* 面包屑 */}
        <nav
          aria-label="面包屑"
          className="flex items-center gap-1.5 text-[11px] text-ink-faint"
        >
          <Link
            href="/maps"
            className="transition-colors hover:text-gold-soft focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
          >
            地图
          </Link>
          <span aria-hidden>/</span>
          <span className="text-ink-dim">隐藏方块</span>
        </nav>

        {/* 标题区 */}
        <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <span className="h-px w-10 bg-gradient-to-r from-transparent to-gold/60" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.4em] text-gold-soft/80">
                Collectibles · 收集物
              </span>
              <GoldDiamond className="h-1.5 w-1.5" />
            </div>
            <h1 className="mt-3 text-h2 tracking-wide text-ink">
              隐藏方块位置
            </h1>
            <p className="mt-2 max-w-2xl text-sm font-light leading-relaxed text-ink-dim">
              全地图共{" "}
              <span className="font-medium text-gold-soft">{totalCubes}</span>{" "}
              个隐藏方块，分布在 {zones.length} 个区域。选择一个区域打开交互地图（已筛选为仅显示方块），查看精确位置并逐个勾选已收集。
            </p>
          </div>
          <Link
            href="/maps"
            className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line px-4 py-2 text-xs font-medium text-ink-dim transition-colors hover:border-gold/40 hover:text-ink focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
          >
            <Icon name="map" className="h-3.5 w-3.5" />
            世界地图
            <span className="transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </Link>
        </div>

        {/* 区域卡（3 张） */}
        <section aria-label="按区域查看隐藏方块" className="mt-6">
          <ul className="grid gap-3 sm:grid-cols-3">
            {zones.map((z) => {
              const meta = MAP_META[z.map];
              const faction = FACTIONS[meta.faction];
              return (
                <li key={z.map}>
                  <Link
                    href={`/maps?map=${z.map}&show=hiddenCube`}
                    className="group flex h-full flex-col rounded-xl border border-line bg-surface p-4 transition-colors hover:border-gold/40 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-[0.2em] ${faction.text}`}
                      >
                        <span aria-hidden>{faction.glyph}</span>{" "}
                        {faction.label}
                      </span>
                      {meta.krTw && (
                        <span className="rounded-sm border border-line px-1 py-px font-mono text-[9px] uppercase leading-none text-ink-faint">
                          KR/TW
                        </span>
                      )}
                    </span>
                    <span className="mt-3 flex items-baseline gap-1.5">
                      <span className="font-mono text-[28px] font-semibold leading-none tabular-nums text-ink">
                        {z.hiddenCubes}
                      </span>
                      <span className="text-[11px] text-ink-faint">
                        个方块
                      </span>
                    </span>
                    <span className="mt-1.5 truncate text-sm text-ink-dim">
                      {meta.label}
                    </span>
                    <span className="mt-auto pt-3 inline-flex items-center gap-1 text-[11px] font-medium text-gold-soft">
                      在地图中查看
                      <span
                        aria-hidden
                        className="transition-transform group-hover:translate-x-0.5"
                      >
                        →
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-ink-faint">
            <Icon name="locate" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            统计口径与参考站一致，仅列出国服/国际服已开放的 3 个区域（合计{" "}
            {totalCubes} 个）；Eltnen / Morheim 的隐藏方块为韩台服数据，可在世界地图中单独查看。
          </p>
        </section>

        {/* 奖励图鉴 */}
        <CubeRewards />

        {/* FAQ */}
        <section aria-labelledby="cube-faq-title" className="mt-12">
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-gold-soft/80">
            FAQ · 常见问题
          </p>
          <h2
            id="cube-faq-title"
            className="mt-2 text-h3 font-semibold tracking-wide text-ink"
          >
            关于隐藏方块
          </h2>
          <div className="mt-4 space-y-2">
            {FAQ.map((item) => (
              <details
                key={item.q}
                className="group rounded-lg border border-line bg-surface px-4"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
                  <span>{item.q}</span>
                  <Icon
                    name="chevron"
                    className="h-4 w-4 shrink-0 text-ink-faint transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="border-t border-line pb-3.5 pt-3 text-[13px] font-light leading-relaxed text-ink-dim">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* 底部返回 */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
          <p className="text-[11px] text-ink-faint">
            {mapManifest.dataNote} 数据提取于 {mapManifest.extractedAt}
            ；奖励物品数据提取于 {cubeRewardsData.extractedAt}。
          </p>
          <Link
            href="/maps"
            className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 px-4 py-2 text-xs font-medium text-gold-soft transition-colors hover:border-gold/70 hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
          >
            浏览完整世界地图
            <span aria-hidden>→</span>
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
