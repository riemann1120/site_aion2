import { dataVersion, dbCategories, dbStats } from "@/data/content";
import { Reveal } from "./Reveal";
import type { IconName } from "./icons";
import { GoldDiamond, Icon } from "./icons";
import { SectionTitle } from "./SectionTitle";

/**
 * 资料库区（第十轮重做——用户反馈：旧版"小图标+大框"、两个表格错落但单调、页面没生气）
 * 设计意图（premium：打破同质卡片阵，让数字本身成为视觉主角，非对称布局 + 活体细节）：
 * - 统计带：6 个大号 mono 数字 + 发丝分隔（去掉小图标框），hover 数字转金
 * - 版本戳：金色脉冲点（数据"活"着同步）
 * - 分类：1 张金色描边的 Featured 卡（武器，Cinzel 01 大索引号 + 角落光晕）
 *   + 其余 7 个编号索引行（02–08，发丝线行，hover 转金 + 箭头滑动）+ 1 个虚线"全部"格
 * - 区块左上角一层极淡金晕作氛围
 */
export function DatabaseSection() {
  const [featured, ...rest] = dbCategories;
  return (
    <section
      id="database"
      className="relative mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-20"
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
          href="#"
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

      {/* 分类：Featured 卡（左 2/5）+ 编号索引行（右 3/5） */}
      <div className="mt-10 grid gap-10 lg:grid-cols-5 lg:gap-8">
        <Reveal delay={120} className="lg:col-span-2">
          <a
            href="#"
            className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-gold/25 bg-surface p-7 transition-colors duration-500 hover:border-gold/50"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gold/15 opacity-60 blur-3xl transition-opacity duration-700 group-hover:opacity-100"
            />
            <span className="font-display text-5xl font-semibold leading-none text-gold/25 transition-colors duration-500 group-hover:text-gold/45">
              01
            </span>
            <span className="mt-8 inline-flex w-fit rounded-lg border border-gold/30 bg-gold/10 p-3 text-gold-soft">
              <Icon name={featured.icon as IconName} className="h-6 w-6" />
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
          </a>
        </Reveal>

        <div className="lg:col-span-3">
          <div className="grid gap-x-8 sm:grid-cols-2">
            {rest.map((c, i) => (
              <Reveal key={c.key} delay={140 + i * 50}>
                <a
                  href="#"
                  className="group flex items-baseline gap-4 border-t border-line px-1 py-5 transition-colors duration-300 hover:bg-surface/50"
                >
                  <span className="font-mono text-xs tabular-nums text-ink-faint transition-colors duration-300 group-hover:text-gold-soft">
                    0{i + 2}
                  </span>
                  <span className="flex min-w-0 items-center gap-2.5 text-[15px] font-medium text-ink transition-colors duration-300 group-hover:text-gold-soft">
                    <Icon
                      name={c.icon as IconName}
                      className="h-4 w-4 shrink-0 text-ink-faint transition-colors duration-300 group-hover:text-gold-soft"
                    />
                    <span className="truncate">{c.name}</span>
                  </span>
                  <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[11px] text-ink-faint transition-colors duration-300 group-hover:text-gold-soft">
                    {c.kinds} 子类
                    <span className="transition-transform duration-500 ease-out-expo group-hover:translate-x-0.5">
                      →
                    </span>
                  </span>
                </a>
              </Reveal>
            ))}
            {/* 第 8 格：虚线"全部"格，补齐 2 列网格 */}
            <Reveal delay={140 + rest.length * 50}>
              <a
                href="#"
                className="group flex items-center justify-center gap-2 border-t border-line px-1 py-5 text-sm text-ink-faint transition-colors duration-300 hover:text-gold-soft"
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
