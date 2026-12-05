import { classes, type Role } from "@/data/content";
import { GoldDiamond } from "./icons";
import { SectionTitle } from "./SectionTitle";

const roleTone: Record<Role, string> = {
  输出: "border-gold/40 text-gold-soft",
  坦克: "border-ember/40 text-ember",
  治疗: "border-azure/40 text-azure",
  辅助: "border-violet/40 text-violet",
};

/**
 * 职业区（台服职业口径 × aion2hub "Two factions" 叙事）
 * 立绘 = 台服职业原画（public/images/classes/*.webp）
 */
export function ClassesSection() {
  return (
    <section id="classes" className="mx-auto w-full max-w-7xl px-4 py-12 md:px-6">
      <SectionTitle
        kicker="Choose Your Path"
        title="选择你的道路"
        desc="九职业，两大阵营——永恒族与亚伯族均可游玩。选择职业，查看定位、武器与完整技能列表。"
        href="#"
        cta="全部职业"
      />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {classes.map((c) => (
          <a
            key={c.name}
            href="#"
            className={`group relative overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-gold/50 ${
              c.unreleased ? "opacity-70" : ""
            }`}
          >
            {/* 立绘 / 纹章（顶部对齐，下缘渐隐入卡底） */}
            <div className="relative aspect-[3/4] w-full overflow-hidden bg-surface-2">
              {c.emblem ? (
                <>
                  {/* 纹章卡：职业徽记 + 角色色晕（拳星仅有 256px 纹章素材） */}
                  <div className="absolute inset-0 bg-gradient-to-b from-gold/20 via-transparent to-transparent" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/images/classes/${c.img}.webp`}
                    alt={c.name}
                    loading="lazy"
                    className="absolute inset-0 m-auto h-3/5 w-3/5 object-contain opacity-90"
                  />
                </>
              ) : (
                <img
                  src={`/images/classes/${c.img}.webp`}
                  alt={c.name}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/25 to-transparent" />
              {c.unreleased && (
                <span className="absolute right-2.5 top-2.5 rounded-full border border-line bg-abyss/80 px-2 py-0.5 text-[10px] text-ink-faint backdrop-blur-sm">
                  待上线
                </span>
              )}
            </div>
            {/* 底部信息条 */}
            <div className="relative -mt-9 px-4 pb-4">
              <p className="font-medium text-ink group-hover:text-gold-soft">
                {c.name}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <span
                  className={`rounded-full border bg-abyss/60 px-2 py-0.5 text-[10px] backdrop-blur-sm ${roleTone[c.role]}`}
                >
                  {c.role}
                </span>
                <span className="text-[11px] text-ink-faint">{c.desc}</span>
              </div>
            </div>
          </a>
        ))}
        {/* 补位卡：占满 5×2 网格 */}
        <a
          href="#"
          className="group flex aspect-[3/4] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line bg-surface/50 transition-colors hover:border-gold/40"
        >
          <GoldDiamond className="h-6 w-6 text-gold/40 transition-colors group-hover:text-gold" />
          <p className="text-sm text-ink-faint">更多职业敬请期待</p>
        </a>
      </div>
    </section>
  );
}
