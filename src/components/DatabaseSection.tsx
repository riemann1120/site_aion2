import { dataVersion, dbCategories, dbStats } from "@/data/content";
import type { IconName } from "./icons";
import { Icon } from "./icons";
import { SectionTitle } from "./SectionTitle";

/**
 * 资料库区：台服结构（分类+数量）× 韩服式统计行与数据版本戳
 */
export function DatabaseSection() {
  return (
    <section id="database" className="mx-auto w-full max-w-7xl px-4 py-12 md:px-6">
      <SectionTitle
        kicker="Database"
        title="探索资料库"
        desc="从一件装备到一段旅程——物品、技能、任务与角色，全部可检索、可筛选，随版本同步更新。"
        href="#"
        cta="进入数据库"
      />

      {/* 统计行（韩服口径：图标 + mono 数字） */}
      <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-surface md:grid-cols-5">
        {dbStats.map((s, i) => (
          <div
            key={s.key}
            className={`flex items-center gap-3 p-4 ${
              i > 0 ? "border-l border-line" : ""
            } ${i >= 2 ? "max-md:border-t max-md:border-line" : ""}`}
          >
            <Icon name={s.icon as IconName} className="h-5 w-5 shrink-0 text-gold-soft/80" />
            <div className="min-w-0">
              <p className="font-mono text-lg tabular-nums leading-tight">
                {s.count.toLocaleString()}
              </p>
              <p className="text-[11px] text-ink-faint">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* 数据版本戳（韩服"客户端构建"口径） */}
      <p className="mt-3 text-right text-[11px] text-ink-faint">
        数据源：{dataVersion.source} · {dataVersion.version} · 更新于{" "}
        {dataVersion.updatedAt}
      </p>

      {/* 分类卡片（台服分类树压平） */}
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {dbCategories.map((c) => (
          <a
            key={c.key}
            href="#"
            className="group rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-gold/40"
          >
            <div className="flex items-start justify-between">
              <span className="rounded-xl border border-line bg-surface-2 p-2.5 text-gold-soft">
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
        ))}
      </div>
    </section>
  );
}
