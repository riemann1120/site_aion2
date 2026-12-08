"use client";

import { useRef, useState } from "react";
import { dataVersion, dbCategories, dbStats } from "@/data/content";
import { Reveal } from "./Reveal";
import { SmartImage } from "./SmartImage";
import type { IconName } from "./icons";
import { GoldDiamond, Icon } from "./icons";
import { SectionTitle } from "./SectionTitle";

/**
 * 资料库区（第十一轮：Featured 卡交互化 + 分类代表图——用户反馈：
 * ① 方块没背景图单调，右上角放张武器图 ② 点 02–08 应替换左大卡，不能回页首
 * ③ 每个分类都要一张代表图 ④ 代表图从资料站挑选入库）
 * 设计意图：
 * - Featured 卡（左 2/5）：右上角为所选分类的代表物图标（径向光晕淡出），
 *   Cinzel 大索引号 / 名称 / 子标 / 子类数随所选分类切换，切换时轻升起动画（.db-swap）
 * - 右侧编号索引行 01–08：全部可点（<button>，键盘可达），点击切换 Featured 卡；
 *   选中行常驻金色 + 淡金底，移动端点选后自动滚回 Featured 卡
 * - "浏览全部分类"：通栏占位入口（指向本区块锚点，待数据库页落地）
 * - 代表图源：public/images/db/cat-*.png（自资料站物品库挑选，见 content.ts 注释）
 */
export function DatabaseSection() {
  const [sel, setSel] = useState<string>(dbCategories[0].key);
  const featRef = useRef<HTMLDivElement>(null);
  const idx = Math.max(
    0,
    dbCategories.findIndex((c) => c.key === sel),
  );
  const featured = dbCategories[idx];

  function select(key: string) {
    setSel(key);
    // 移动端 Featured 卡在行列表上方：切换后滚回视野
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      featRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  return (
    <section
      id="database"
      className="relative mx-auto w-full max-w-7xl overflow-x-clip px-4 py-16 md:px-6 md:py-20"
    >
      {/* 氛围金晕（极淡，不抢内容） */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-12 left-1/4 h-72 w-72 rounded-full bg-gold/10 blur-3xl"
      />

      <Reveal>
        <SectionTitle
          kicker="Database"
          title="探索资料库"
          desc="从一件装备到一段旅程——物品、技能、任务与角色，全部可检索、可筛选，随版本同步更新。"
          href="#database"
          cta="进入数据库"
        />
      </Reveal>

      {/* 统计台账：数字本身是主角（3xl mono），无图标框 */}
      <Reveal delay={80}>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3 xl:grid-cols-6">
          {dbStats.map((s) => (
            <div
              key={s.key}
              className="group flex flex-col gap-2 bg-surface p-5 transition-colors duration-500 hover:bg-surface-2/70"
            >
              <p className="flex items-center gap-2 text-[11px] tracking-[0.18em] text-ink-faint">
                <span className="h-1 w-1 shrink-0 rotate-45 bg-gold/60" />
                {s.label}
              </p>
              <p className="font-mono text-2xl leading-none tabular-nums text-ink transition-colors duration-500 group-hover:text-gold-soft md:text-[28px]">
                {s.count.toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      </Reveal>

      {/* 数据版本戳 + 同步脉冲点 */}
      <p className="mt-3 flex items-center justify-end gap-2 text-[11px] text-ink-faint">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold/50 motion-reduce:animate-none" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-gold" />
        </span>
        数据源：{dataVersion.source} · {dataVersion.version} · 更新于{" "}
        {dataVersion.updatedAt}
      </p>

      {/* 分类：Featured 卡（左 2/5，随选中切换 + 代表图）+ 编号索引行（右 3/5） */}
      <div className="mt-10 grid gap-10 lg:grid-cols-5 lg:gap-8">
        <Reveal delay={120} className="lg:col-span-2">
          <div
            ref={featRef}
            className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-gold/25 bg-surface p-7 transition-colors duration-500 hover:border-gold/50"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gold/15 opacity-60 blur-3xl transition-opacity duration-700 group-hover:opacity-100"
            />

            {/* 分类代表图：右上角，径向淡出融入卡片
                P2：接入 SmartImage 骨架屏——.db-swap 移到 wrapper（key 切换分类时 remount 重放） */}
            <SmartImage
              key={`img-${featured.key}`}
              src={featured.img}
              alt={`${featured.name}·代表物`}
              width={256}
              height={256}
              wrapperClassName="db-swap pointer-events-none absolute right-3 top-3 h-36 w-36 select-none md:h-40 md:w-40"
              imgClassName="h-full w-full object-contain opacity-90 transition-transform duration-700 ease-out-expo [mask-image:radial-gradient(circle_at_55%_45%,black_52%,transparent_74%)] group-hover:scale-[1.04]"
            />

            {/* 卡内容：随分类切换，轻升起 */}
            <div key={`body-${featured.key}`} className="db-swap relative flex h-full flex-1 flex-col">
              <span className="font-display text-5xl font-semibold leading-none text-gold/25 transition-colors duration-500 group-hover:text-gold/45">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <span className="mt-8 inline-flex w-fit rounded-lg border border-gold/30 bg-gold/10 p-3 text-gold-soft">
                <Icon
                  name={featured.icon as IconName}
                  className="h-6 w-6"
                />
              </span>
              <p className="mt-6 text-2xl font-bold text-ink transition-colors duration-500 group-hover:text-gold-soft">
                {featured.name}
              </p>
              <p className="mt-2 text-sm font-light text-ink-faint">
                {featured.sub}
              </p>
              <span className="mt-auto flex items-center gap-2 pt-8 text-sm text-gold-soft">
                {featured.kinds} 个子类
                <span className="transition-transform duration-500 ease-out-expo group-hover:translate-x-1">
                  →
                </span>
              </span>
            </div>
          </div>
        </Reveal>

        <div className="lg:col-span-3">
          <div className="grid gap-x-8 sm:grid-cols-2">
            {dbCategories.map((c, i) => {
              const active = c.key === sel;
              return (
                <Reveal key={c.key} delay={140 + i * 40}>
                  <button
                    type="button"
                    onClick={() => select(c.key)}
                    aria-pressed={active}
                    className={
                      "group flex w-full items-baseline gap-4 border-t border-line px-1 py-5 text-left transition-colors duration-300 hover:bg-surface/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/50 " +
                      (active ? "bg-gold/[0.04]" : "")
                    }
                  >
                    <span
                      className={
                        "font-mono text-xs tabular-nums transition-colors duration-300 " +
                        (active
                          ? "text-gold-soft"
                          : "text-ink-faint group-hover:text-gold-soft")
                      }
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span
                      className={
                        "flex min-w-0 items-center gap-2.5 text-[15px] font-medium transition-colors duration-300 " +
                        (active
                          ? "text-gold-soft"
                          : "text-ink group-hover:text-gold-soft")
                      }
                    >
                      <Icon
                        name={c.icon as IconName}
                        className={
                          "h-4 w-4 shrink-0 transition-colors duration-300 " +
                          (active
                            ? "text-gold-soft"
                            : "text-ink-faint group-hover:text-gold-soft")
                        }
                      />
                      <span className="truncate">{c.name}</span>
                    </span>
                    <span
                      className={
                        "ml-auto flex shrink-0 items-center gap-1.5 text-[11px] transition-colors duration-300 " +
                        (active
                          ? "text-gold-soft"
                          : "text-ink-faint group-hover:text-gold-soft")
                      }
                    >
                      {c.kinds} 子类
                      <span className="transition-transform duration-500 ease-out-expo group-hover:translate-x-0.5">
                        →
                      </span>
                    </span>
                  </button>
                </Reveal>
              );
            })}
            {/* 通栏占位入口：浏览全部分类（待数据库页落地） */}
            <Reveal delay={140 + dbCategories.length * 40} className="sm:col-span-2">
              <a
                href="#database"
                className="group flex items-center justify-center gap-2 border-t border-line px-1 py-5 text-sm text-ink-faint transition-colors duration-300 hover:text-gold-soft focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/50"
              >
                浏览全部分类
                <GoldDiamond className="h-1.5 w-1.5" />
                <span className="transition-transform duration-500 ease-out-expo group-hover:translate-x-0.5">
                  →
                </span>
              </a>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
