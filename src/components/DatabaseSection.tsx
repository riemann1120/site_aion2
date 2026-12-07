import { dataVersion, dbCategories, dbStats } from "@/data/content";
import { Reveal } from "./Reveal";
import type { IconName } from "./icons";
import { Icon } from "./icons";
import { SectionTitle } from "./SectionTitle";

/**
 * 资料库区：台服结构（分类+数量）× 韩服式统计行与数据版本戳
 * P1：统计带改 gap-px 发丝线网格（6 项满铺，消除孤儿卡 + 死区）；卡片加 hover 抬升
 */
export function DatabaseSection() {
  return (
    <section id="database" className="mx-auto w-full max-w-7xl px-4 py-20 md:px-6 md:py-24">
      <Reveal>
        <SectionTitle
          kicker="Database"
          title="探索资料库"
          desc="从一件装备到一段旅程——物品、技能、任务与角色，全部可检索、可筛选，随版本同步更新。"
          href="#"
          cta="进入数据库"
        />
      </Reveal>

      {/* 统计带（韩服口径：图标 + mono 数字；gap-px + bg-line 生成 1px 发丝分隔） */}
      <Reveal delay={80}>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3">
          {dbStats.map((s) => (
            <div
              key={s.key}
              className="flex items-center gap-3 bg-surface p-4 md:p-5"
            >
              <Icon
                name={s.icon as IconName}
                className="h-5 w-5 shrink-0 text-gold-soft/80"
              />
              <div className="min-w-0">
                <p className="font-mono text-lg tabular-nums leading-tight">
                  {s.count.toLocaleString()}
                </p>
                <p className="text-[11px] text-ink-faint">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </Reveal>

      {/* 数据版本戳（韩服"客户端构建"口径） */}
      <p className="mt-3 text-right text-[11px] text-ink-faint">
        数据源：{dataVersion.source} · {dataVersion.version} · 更新于{" "}
        {dataVersion.updatedAt}
      </p>

      {/* 分类卡片（台服分类树压平） */}
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {dbCategories.map((c, i) => (
          <Reveal key={c.key} delay={i * 60}>
            <a
              href="#"
              className="group block h-full rounded-xl border border-line bg-surface p-5 transition-all duration-500 ease-out-expo hover:border-gold/40 motion-safe:hover:-translate-y-0.5"
            >
              <div className="flex items-start justify-between">
                <span className="rounded-lg border border-line bg-surface-2 p-2.5 text-gold-soft">
                  <Icon name={c.icon as IconName} className="h-5 w-5" />
                </span>
                <span className="text-[11px] text-ink-faint transition-colors group-hover:text-gold-soft">
                  {c.kinds} 个子类 →
                </span>
              </div>
              <p className="mt-4 font-medium text-ink group-hover:text-gold-soft">
                {c.name}
              </p>
              <p className="mt-1 truncate text-xs text-ink-faint">{c.sub}</p>
            </a>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
