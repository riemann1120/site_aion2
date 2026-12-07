import { classes, type Role } from "@/data/content";
import { Reveal } from "./Reveal";
import { GoldDiamond } from "./icons";
import { SectionTitle } from "./SectionTitle";
import { SmartImage } from "./SmartImage";

const roleTone: Record<Role, string> = {
  输出: "border-gold/40 text-gold-soft",
  坦克: "border-ember/40 text-ember",
  治疗: "border-azure/40 text-azure",
  辅助: "border-violet/40 text-violet",
};

/** P2 统一卡片 hover 语言：金色顶发丝线自隐至显 + 抬升 + 焦点金环 */
const cardHover =
  "after:absolute after:inset-x-4 after:top-0 after:h-px after:bg-gradient-to-r after:from-transparent after:via-gold/70 after:to-transparent after:opacity-0 after:transition-opacity after:duration-500 group-hover:after:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";

/**
 * 职业区（台服职业口径 × aion2hub "Two factions" 叙事）
 * 立绘 = 台服职业原画（public/images/classes/*.webp）
 * P1：整区改为 abyss-deep 色带 + 上下发丝线，打破同色堆叠
 * P2：立绘/纹章接入 SmartImage 骨架屏；hover 金色发丝线；卡名统一 text-h3
 */
export function ClassesSection() {
  return (
    <section id="classes" className="border-y border-line/70 bg-surface/60">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-20">
        <Reveal>
          <SectionTitle
            kicker="Choose Your Path"
            title="选择你的道路"
            desc="九职业，两大阵营——永恒族与亚伯族均可游玩。选择职业，查看定位、武器与完整技能列表。"
            href="#"
            cta="全部职业"
          />
        </Reveal>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {classes.map((c, i) => (
            <Reveal key={c.name} delay={(i % 5) * 80}>
              <a
                href="#"
                className={`group relative block h-full overflow-hidden rounded-xl border border-line bg-surface-2 transition-all duration-500 ease-out-expo hover:border-gold/50 motion-safe:hover:-translate-y-0.5 ${cardHover} ${
                  c.unreleased ? "opacity-70" : ""
                }`}
              >
                {/* 立绘 / 纹章（顶部对齐，下缘渐隐入卡底） */}
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-abyss/60">
                  {c.emblem ? (
                    <>
                      {/* 纹章卡：职业徽记 + 角色色晕（拳星仅有 256px 纹章素材） */}
                      <div className="absolute inset-0 bg-gradient-to-b from-gold/20 via-transparent to-transparent" />
                      <SmartImage
                        src={`/images/classes/${c.img}.webp`}
                        alt={c.name}
                        wrapperClassName="absolute inset-0 m-auto h-3/5 w-3/5"
                        imgClassName="h-full w-full object-contain opacity-90"
                      />
                    </>
                  ) : (
                    <SmartImage
                      src={`/images/classes/${c.img}.webp`}
                      alt={c.name}
                      wrapperClassName="absolute inset-0"
                      imgClassName="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-surface-2 via-surface-2/25 to-transparent" />
                  {c.unreleased && (
                    <span className="absolute right-2.5 top-2.5 rounded-full border border-line bg-abyss/80 px-2 py-0.5 text-[10px] text-ink-faint backdrop-blur-sm">
                      待上线
                    </span>
                  )}
                </div>
                {/* 底部信息条 */}
                <div className="relative -mt-9 px-4 pb-4">
                  <p className="text-h3 font-medium text-ink group-hover:text-gold-soft">
                    {c.name}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span
                      className={`rounded border bg-abyss/60 px-2 py-0.5 text-[10px] backdrop-blur-sm ${roleTone[c.role]}`}
                    >
                      {c.role}
                    </span>
                    <span className="text-[11px] text-ink-faint">
                      {c.desc}
                    </span>
                  </div>
                </div>
              </a>
            </Reveal>
          ))}
          {/* 补位卡：占满 5×2 网格。高度交给内层 aspect 容器——
              同行有职业卡时 flex-1 拉伸对齐行高；3 列下独占一行时由 aspect 撑出完整卡高 */}
          <Reveal delay={4 * 80}>
            <a
              href="#"
              className={`group flex h-full w-full flex-col overflow-hidden rounded-xl border border-dashed border-line bg-surface-2/40 transition-all duration-500 ease-out-expo hover:border-gold/40 motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60`}
            >
              <div className="flex aspect-[3/4] w-full flex-1 flex-col items-center justify-center gap-3">
                <GoldDiamond className="h-6 w-6 text-gold/40 transition-colors group-hover:text-gold" />
                <p className="text-sm text-ink-faint">更多职业敬请期待</p>
              </div>
            </a>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
