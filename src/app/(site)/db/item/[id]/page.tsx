import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { items } from "@/data/items";
import type { Confidence } from "@/data/schema";
import { Reveal } from "@/components/Reveal";
import { SmartImage } from "@/components/SmartImage";

export function generateStaticParams() {
  return items.map((i) => ({ id: i.id }));
}

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params) {
  const { id } = await params;
  const item = items.find((i) => i.id === id);
  return {
    title: item
      ? `${item.name} · 物品 | AION2 国服资料站`
      : "物品未收录 | AION2 国服资料站",
    description: item
      ? `${item.name}（${item.nameEn}）：${item.rarity} ${item.category}，物品等级 ${item.itemLevel}，攻击 ${item.stats[0]?.value ?? "—"}。数据源自游戏客户端多源交叉验证。`
      : "该物品暂未收录。",
  };
}

const linkFocus =
  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";

const confidenceMeta: Record<Confidence, { label: string; cls: string }> = {
  high: { label: "多源一致", cls: "border-jade/40 bg-jade/10 text-jade" },
  medium: {
    label: "待人工确认",
    cls: "border-gold/40 bg-gold/10 text-gold-soft",
  },
  low: { label: "Agent 推测", cls: "border-ember/40 bg-ember/10 text-ember" },
};

function ConfidenceBadge({ level }: { level: Confidence }) {
  const m = confidenceMeta[level];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${m.cls}`}
    >
      {m.label}
    </span>
  );
}

/** 稀有度色调（与首页 GearShowcase 同一套语言：神话紫 / 传说金 / 稀有蓝） */
type RarityTone = {
  chip: string;
  frame: string;
  aura: string;
  glow: string;
};

const rarityTones: Record<string, RarityTone> = {
  传说: {
    chip: "border-gold/40 bg-gold/15 text-gold-soft",
    frame: "border-gold/40",
    aura: "from-gold/25 via-gold/5",
    glow: "shadow-[0_0_44px_var(--c-gold-glow)]",
  },
  神话: {
    chip: "border-violet/50 bg-violet/15 text-violet-text",
    frame: "border-violet/50",
    aura: "from-violet/30 via-violet/8",
    glow: "shadow-[0_0_44px_var(--c-violet-glow)]",
  },
  史诗: {
    chip: "border-violet/40 bg-violet/10 text-violet",
    frame: "border-violet/40",
    aura: "from-violet/25 via-violet/6",
    glow: "shadow-[0_0_44px_var(--c-violet-glow-sm)]",
  },
  稀有: {
    chip: "border-azure/40 bg-azure/15 text-azure",
    frame: "border-azure/40",
    aura: "from-azure/25 via-azure/6",
    glow: "shadow-[0_0_44px_var(--c-azure-glow)]",
  },
};

const goldTone: RarityTone = rarityTones["传说"];

/** 区块卡（编号索引 + 金色发丝线，延续首页 01–08 索引语言） */
function SectionCard({
  title,
  index,
  children,
}: {
  title: string;
  index?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-surface/60 p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-3 text-sm font-semibold tracking-widest text-ink-dim">
        <span
          aria-hidden
          className="h-px w-6 bg-gradient-to-r from-gold/70 to-transparent"
        />
        {index && (
          <span className="font-mono text-[10px] font-normal tracking-[0.2em] text-gold-soft/70">
            {index}
          </span>
        )}
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * Suspense fallback：近似最终版式（图标舞台 + 标题 + 两栏卡片），
 * 避免通用 spinner 造成的布局跳动（Next 16 instant-navigation 文档建议）。
 */
function ItemSkeleton() {
  return (
    <div aria-hidden className="motion-safe:animate-pulse">
      <div className="mb-8 h-3 w-44 rounded bg-surface-2/70" />
      <div className="mb-10 flex flex-col gap-7 sm:flex-row sm:items-center sm:gap-8">
        <div className="mx-auto h-36 w-36 shrink-0 rounded-2xl bg-surface-2/70 sm:mx-0 sm:h-40 sm:w-40" />
        <div className="w-full flex-1 space-y-3">
          <div className="h-5 w-56 rounded bg-surface-2/70" />
          <div className="h-9 w-3/4 max-w-80 rounded bg-surface-2/70" />
          <div className="h-4 w-52 rounded bg-surface-2/60" />
          <div className="h-6 w-full max-w-md rounded bg-surface-2/50" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <div className="h-64 rounded-2xl bg-surface-2/60" />
          <div className="h-32 rounded-2xl bg-surface-2/50" />
        </div>
        <div className="h-96 rounded-2xl bg-surface-2/50 lg:col-span-2" />
      </div>
    </div>
  );
}

export default function ItemPage({ params }: Params) {
  return (
    <div className="min-h-full">
      {/* 顶栏：返回首页（App Shell 共享部分，留在 Suspense 之外） */}
      <header className="border-b border-line/70">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className={`flex items-center gap-2.5 rounded-sm ${linkFocus}`}
          >
            <span className="font-display text-base font-bold tracking-widest text-gilt">
              AION 2
            </span>
            <span className="hidden text-xs text-ink-faint sm:inline">
              国服资料站
            </span>
          </Link>
          <Link
            href="/"
            className={`rounded-full border border-line px-4 py-1.5 text-xs text-ink-dim transition-colors duration-300 hover:border-gold/50 hover:text-gold-soft ${linkFocus}`}
          >
            ← 返回首页
          </Link>
        </div>
      </header>

      <div className="hero-glow">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-6 sm:px-6">
          {/*
            params 是 URL data：在 Suspense 边界内读取，顶栏/页脚留在共享
            App Shell，条目内容随导航流式流入（Next 16 instant navigations）。
            静态导出时 Suspense 在构建期已解析，首屏无 fallback 闪现。
          */}
          <Suspense fallback={<ItemSkeleton />}>
            <ItemDetails params={params} />
          </Suspense>
        </div>
      </div>

      {/* 页脚 */}
      <footer className="border-t border-line/70 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-ink-faint sm:flex-row sm:px-6">
          <span className="font-display tracking-widest text-ink-dim">
            AION 2 国服资料站
          </span>
          <span>本站为玩家自建资料站，与 NC Soft / 国服代理商无关联</span>
        </div>
      </footer>
    </div>
  );
}

/** 条目内容（在 Suspense 内读取 params） */
async function ItemDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = items.find((i) => i.id === id);
  if (!item) notFound();

  const tone = rarityTones[item.rarity] ?? goldTone;
  const heroStat = item.stats.find((s) => s.label === "攻击力");
  const restStats = item.stats.filter((s) => s.label !== heroStat?.label);

  return (
    <>
      <Reveal>
            {/* 面包屑 */}
            <nav className="mb-8 text-xs text-ink-faint">
              <Link
                href="/"
                className={`rounded-sm transition-colors hover:text-gold-soft ${linkFocus}`}
              >
                首页
              </Link>
              <span className="mx-2 text-ink-faint/60">/</span>
              <span>资料库</span>
              <span className="mx-2 text-ink-faint/60">/</span>
              <span>{item.category}</span>
              <span className="mx-2 text-ink-faint/60">/</span>
              <span className="text-ink-dim">{item.name}</span>
            </nav>

            {/* 条目头部：稀有度色系的图标舞台（product spotlight） */}
            <div className="mb-10 flex flex-col gap-7 sm:flex-row sm:items-center sm:gap-8">
              <div className="relative mx-auto h-36 w-36 shrink-0 sm:mx-0 sm:h-40 sm:w-40">
                <div
                  aria-hidden
                  className={`absolute -inset-3 rounded-[1.75rem] bg-gradient-to-b ${tone.aura} to-transparent`}
                />
                <div
                  className={`relative flex h-full w-full items-center justify-center rounded-2xl border bg-surface ${tone.frame} ${tone.glow}`}
                >
                  <SmartImage
                    src={item.icon}
                    alt={`${item.name} 图标`}
                    wrapperClassName="relative h-28 w-28 sm:h-32 sm:w-32"
                    imgClassName="h-full w-full object-contain"
                    priority
                    width={256}
                    height={256}
                  />
                </div>
              </div>
              <div>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone.chip}`}
                  >
                    {item.rarity}
                  </span>
                  <span className="rounded-full border border-line bg-surface/60 px-2.5 py-0.5 font-mono text-xs text-ink-faint">
                    #{item.id}
                  </span>
                  <ConfidenceBadge level="high" />
                </div>
                <h1 className="font-display text-4xl font-bold tracking-wide text-gilt sm:text-5xl">
                  {item.name}
                </h1>
                {item.nameEn && (
                  <p className="mt-2 text-sm italic text-ink-dim">
                    {item.nameEn}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2 text-xs text-ink-dim">
                  {[
                    item.category,
                    `可装备：${item.classes.join(" / ")}`,
                    `物品等级 ${item.itemLevel}`,
                    `装备等级 ${item.equipLevel}+`,
                    item.race,
                  ]
                    .filter(Boolean)
                    .map((t) => (
                      <span
                        key={t}
                        className="rounded-full border border-line bg-surface/60 px-2.5 py-1"
                      >
                        {t}
                      </span>
                    ))}
                </div>
              </div>
            </div>
          </Reveal>

          {/* 主体两栏 */}
          <div className="grid gap-6 lg:grid-cols-5">
            <Reveal className="space-y-6 lg:col-span-3">
              <SectionCard title="基本属性" index="01">
                {heroStat && (
                  <div className="mb-5 rounded-xl border border-gold/25 bg-gradient-to-b from-gold/12 via-gold/4 to-transparent px-4 py-4 sm:px-5">
                    <div className="text-[11px] font-medium uppercase tracking-[0.3em] text-gold-soft/85">
                      {heroStat.label}
                    </div>
                    <div className="mt-1.5 font-mono text-3xl font-semibold tracking-tight text-gilt sm:text-4xl">
                      {heroStat.value}
                    </div>
                  </div>
                )}
                <dl className="divide-y divide-line/60">
                  {restStats.map((s) => (
                    <div
                      key={s.label}
                      className="flex items-center justify-between py-2.5"
                    >
                      <dt className="text-sm text-ink-dim">{s.label}</dt>
                      <dd className="font-mono text-sm text-ink">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              </SectionCard>

              <SectionCard title="获取途径" index="02">
                <p className="text-sm leading-relaxed text-ink">
                  {item.acquisition?.text}
                </p>
                {item.acquisition && (
                  <div className="mt-3">
                    <ConfidenceBadge level={item.acquisition.confidence} />
                  </div>
                )}
              </SectionCard>

              <SectionCard title="交易与槽位" index="03">
                <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
                  {(
                    [
                      ["个人交易", item.tradeable],
                      ["仓库保管", item.storage],
                      ["分解", item.disassemble],
                      ["魔石栏位", `${item.manastoneSlots} 孔`],
                      ["神石栏位", `${item.theostoneSlots} 孔`],
                      ["灵魂刻印", `${item.soulInscriptionOptions} 项`],
                    ] as [string, string | boolean][]
                  ).map(([label, val]) => (
                    <div
                      key={label}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="text-ink-dim">{label}</span>
                      {typeof val === "boolean" ? (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] ${
                            val
                              ? "border-jade/40 bg-jade/10 text-jade"
                              : "border-line text-ink-faint"
                          }`}
                        >
                          {val ? "可" : "不可"}
                        </span>
                      ) : (
                        <span className="font-mono text-sm text-ink">
                          {val}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                {item.appearance && (
                  <p className="mt-4 border-t border-line/60 pt-3 text-xs text-ink-faint">
                    外观：<span className="text-ink-dim">{item.appearance}</span>
                  </p>
                )}
              </SectionCard>
            </Reveal>

            <Reveal className="lg:col-span-2" delay={80}>
              <SectionCard
                title={`灵魂刻印池（${item.soulInscriptionPool.length} 项）`}
                index="04"
              >
                <ul className="grid gap-x-8 sm:grid-cols-2">
                  {item.soulInscriptionPool.map((o) => (
                    <li
                      key={o.label}
                      className="-mx-2 flex items-center justify-between gap-3 rounded-md border-b border-line/40 px-2 py-2.5 text-xs transition-colors duration-300 hover:bg-surface-2/60"
                    >
                      <span className="text-ink-dim">{o.label}</span>
                      <span className="font-mono text-ink">{o.range}</span>
                    </li>
                  ))}
                </ul>
              </SectionCard>
            </Reveal>
          </div>

          {/* 同系装备 */}
          <Reveal className="mt-6">
            <SectionCard title="同系装备" index="05">
              <ul className="space-y-2">
                {item.related.map((r) => {
                  const rel = r.id ? items.find((i) => i.id === r.id) : undefined;
                  const rowCls =
                    "flex flex-wrap items-center gap-2 rounded-lg border border-line/60 bg-[var(--c-overlay)] px-4 py-2.5";
                  return (
                    <li key={r.name}>
                      {rel ? (
                        <Link
                          href={`/db/item/${rel.id}`}
                          className={`${rowCls} group transition-all duration-300 ease-out-expo hover:border-gold/40 hover:bg-surface/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60 motion-safe:hover:translate-x-1 motion-reduce:transition-none`}
                        >
                          <span className="text-sm font-medium text-gold-soft">
                            {r.name}
                          </span>
                          {r.id && (
                            <span className="font-mono text-xs text-ink-faint">
                              #{r.id}
                            </span>
                          )}
                          {r.note && (
                            <span className="text-xs text-ink-dim">
                              {r.note}
                            </span>
                          )}
                          <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-[11px] text-gold-soft">
                            查看词条
                            <span
                              aria-hidden
                              className="transition-transform duration-300 group-hover:translate-x-0.5"
                            >
                              →
                            </span>
                          </span>
                        </Link>
                      ) : (
                        <div className={rowCls}>
                          <span className="text-sm text-ink">{r.name}</span>
                          {r.id && (
                            <span className="font-mono text-xs text-ink-faint">
                              #{r.id}
                            </span>
                          )}
                          {r.note && (
                            <span className="text-xs text-ink-dim">
                              {r.note}
                            </span>
                          )}
                          <span className="ml-auto rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-faint">
                            详情页即将收录
                          </span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </SectionCard>
          </Reveal>

          {/* 数据来源 + 更新记录 */}
          <Reveal className="mt-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <SectionCard title="数据来源与置信度" index="06">
                <ul className="space-y-3">
                  {item.sources.map((s, i) => (
                    <li
                      key={s.url}
                      className="flex items-baseline gap-2.5 text-sm"
                    >
                      <span className="shrink-0 font-mono text-[10px] text-gold-soft/70">
                        S{i + 1}
                      </span>
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`group inline-flex items-baseline gap-1 rounded-sm text-azure underline-offset-2 transition-colors hover:text-gold-soft hover:underline ${linkFocus}`}
                      >
                        {s.name}
                        <span
                          aria-hidden
                          className="text-xs opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                        >
                          ↗
                        </span>
                      </a>
                      {s.note && (
                        <span className="text-xs text-ink-faint">{s.note}</span>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 border-t border-line/60 pt-3 text-xs leading-relaxed text-ink-faint">
                  多源一致 = 机器可读、多来源交叉验证；待人工确认 = 单源或推断，发布前需人工复核；Agent
                  推测 = 自动生成、未经证实，仅作线索。
                </p>
              </SectionCard>

              <SectionCard title="更新记录" index="07">
                <ol className="relative space-y-6 border-l border-line/70 pl-5">
                  {item.changelog.map((c) => (
                    <li key={c.date} className="relative">
                      <span
                        aria-hidden
                        className="absolute -left-[24px] top-1.5 h-2 w-2 rounded-full border border-gold/70 bg-abyss"
                      />
                      <span className="font-mono text-xs text-gold-soft">
                        {c.date}
                      </span>
                      <p className="mt-1 text-sm text-ink">{c.text}</p>
                      <p className="mt-0.5 text-xs text-ink-faint">
                        记录者：{c.by}
                      </p>
                    </li>
                  ))}
                </ol>
              </SectionCard>
            </div>
          </Reveal>

          {/* 数据版本戳（金色脉冲点：与首页资料库区块同款「活着」语言） */}
          <Reveal>
            <p className="mt-10 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-xs text-ink-faint">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold/50 motion-reduce:animate-none" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-gold" />
              </span>
              <span>
                数据取自游戏客户端 · 台服数据 v125（2026-10-29）· 词条收录{" "}
                {item.createdAt} · 最后更新 {item.updatedAt}
              </span>
            </p>
          </Reveal>
    </>
  );
}