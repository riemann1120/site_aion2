import Link from "next/link";
import { notFound } from "next/navigation";
import { items } from "@/data/items";
import type { Confidence, ItemEntry } from "@/data/schema";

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

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-surface/60 p-5 sm:p-6">
      <h2 className="mb-4 text-sm font-semibold tracking-widest text-ink-dim">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function ItemPage({ params }: Params) {
  const { id } = await params;
  const item = items.find((i) => i.id === id);
  if (!item) notFound();

  return (
    <div className="min-h-full">
      {/* 顶栏：返回首页 */}
      <header className="border-b border-line/70">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="font-display text-base font-bold tracking-widest text-gilt">
              AION 2
            </span>
            <span className="hidden text-xs text-ink-faint sm:inline">
              国服资料站
            </span>
          </Link>
          <Link
            href="/"
            className="rounded-full border border-line px-4 py-1.5 text-xs text-ink-dim transition hover:border-gold/50 hover:text-gold-soft"
          >
            ← 返回首页
          </Link>
        </div>
      </header>

      <div className="hero-glow">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-6 sm:px-6">
          {/* 面包屑 */}
          <nav className="mb-6 text-xs text-ink-faint">
            <Link href="/" className="transition hover:text-gold-soft">
              首页
            </Link>
            <span className="mx-2">/</span>
            <span>资料库</span>
            <span className="mx-2">/</span>
            <span>{item.category}</span>
            <span className="mx-2">/</span>
            <span className="text-ink-dim">{item.name}</span>
          </nav>

          {/* 条目头部 */}
          <div className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="relative mx-auto h-32 w-32 shrink-0 sm:mx-0">
              <div className="absolute -inset-3 rounded-3xl bg-[radial-gradient(circle_at_50%_35%,rgba(181,123,232,0.35),rgba(217,169,63,0.12)_55%,transparent_75%)]" />
              <div className="relative flex h-full w-full items-center justify-center rounded-2xl border border-violet/30 bg-surface">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.icon}
                  alt={`${item.name} 图标`}
                  className="h-24 w-24 object-contain"
                />
              </div>
            </div>
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-violet/40 bg-violet/10 px-2.5 py-0.5 text-xs font-medium text-violet">
                  {item.rarity}
                </span>
                <span className="font-mono text-xs text-ink-faint">
                  #{item.id}
                </span>
                <ConfidenceBadge level="high" />
              </div>
              <h1 className="font-display text-3xl font-bold tracking-wide text-gilt sm:text-4xl">
                {item.name}
              </h1>
              <p className="mt-1 text-sm italic text-ink-dim">{item.nameEn}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-ink-dim">
                {[
                  item.category,
                  `可装备：${item.classes.join(" / ")}`,
                  `物品等级 ${item.itemLevel}`,
                  `装备等级 ${item.equipLevel}+`,
                  item.race,
                ].map((t) => (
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

          {/* 主体两栏 */}
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="space-y-6 lg:col-span-3">
              <SectionCard title="基本属性">
                <dl className="divide-y divide-line/60">
                  {item.stats.map((s) => (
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

              <SectionCard title="获取途径">
                <p className="text-sm leading-relaxed text-ink">{item.acquisition?.text}</p>
                {item.acquisition && (
                  <div className="mt-3">
                    <ConfidenceBadge level={item.acquisition.confidence} />
                  </div>
                )}
              </SectionCard>

              <SectionCard title="交易与槽位">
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
                    <div key={label} className="flex items-center justify-between">
                      <span className="text-ink-dim">{label}</span>
                      <span
                        className={
                          typeof val === "boolean"
                            ? val
                              ? "text-jade"
                              : "text-ink-faint"
                            : "text-ink"
                        }
                      >
                        {typeof val === "boolean" ? (val ? "可" : "不可") : val}
                      </span>
                    </div>
                  ))}
                </div>
                {item.appearance && (
                  <p className="mt-4 border-t border-line/60 pt-3 text-xs text-ink-faint">
                    外观：<span className="text-ink-dim">{item.appearance}</span>
                  </p>
                )}
              </SectionCard>
            </div>

            <div className="lg:col-span-2">
              <SectionCard title={`灵魂刻印池（${item.soulInscriptionPool.length} 项）`}>
                <ul className="space-y-1.5">
                  {item.soulInscriptionPool.map((o) => (
                    <li
                      key={o.label}
                      className="flex items-center justify-between rounded-lg bg-abyss/50 px-3 py-2 text-xs"
                    >
                      <span className="text-ink-dim">{o.label}</span>
                      <span className="font-mono text-ink">{o.range}</span>
                    </li>
                  ))}
                </ul>
              </SectionCard>
            </div>
          </div>

          {/* 同系装备 */}
          <div className="mt-6">
            <SectionCard title="同系装备">
              <ul className="space-y-2">
                {item.related.map((r) => {
                  const rel = r.id
                    ? items.find((i) => i.id === r.id)
                    : undefined;
                  return (
                    <li
                      key={r.name}
                      className="flex flex-wrap items-center gap-2 rounded-lg border border-line/60 bg-abyss/40 px-4 py-2.5"
                    >
                      {rel ? (
                        <Link
                          href={`/db/item/${rel.id}`}
                          className="text-sm text-gold-soft underline-offset-2 transition hover:underline"
                        >
                          {r.name}
                        </Link>
                      ) : (
                        <span className="text-sm text-ink">{r.name}</span>
                      )}
                      {r.id && (
                        <span className="font-mono text-xs text-ink-faint">
                          #{r.id}
                        </span>
                      )}
                      {r.note && (
                        <span className="text-xs text-ink-dim">{r.note}</span>
                      )}
                      <span
                        className={`ml-auto rounded-full border px-2 py-0.5 text-[11px] ${
                          rel
                            ? "border-gold/40 bg-gold/10 text-gold-soft"
                            : "border-line text-ink-faint"
                        }`}
                      >
                        {rel ? "查看词条 →" : "详情页即将收录"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </SectionCard>
          </div>

          {/* 数据来源 + 更新记录 */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <SectionCard title="数据来源与置信度">
              <ul className="space-y-3">
                {item.sources.map((s) => (
                  <li key={s.url} className="text-sm">
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-azure underline-offset-2 transition hover:text-gold-soft hover:underline"
                    >
                      {s.name}
                    </a>
                    {s.note && (
                      <span className="ml-2 text-xs text-ink-faint">
                        {s.note}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-line/60 pt-3 text-xs leading-relaxed text-ink-faint">
                多源一致 = 机器可读、多来源交叉验证；待人工确认 = 单源或推断，发布前需人工复核；Agent
                推测 = 自动生成、未经证实，仅作线索。
              </p>
            </SectionCard>

            <SectionCard title="更新记录">
              <ul className="space-y-3">
                {item.changelog.map((c) => (
                  <li key={c.date} className="text-sm">
                    <span className="font-mono text-xs text-gold-soft">
                      {c.date}
                    </span>
                    <p className="mt-1 text-ink">{c.text}</p>
                    <p className="mt-0.5 text-xs text-ink-faint">记录者：{c.by}</p>
                  </li>
                ))}
              </ul>
            </SectionCard>
          </div>

          {/* 数据版本戳 */}
          <p className="mt-8 text-center text-xs text-ink-faint">
            数据取自游戏客户端 · 台服数据 v125（2026-10-29）· 词条收录{" "}
            {item.createdAt} · 最后更新 {item.updatedAt}
          </p>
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
