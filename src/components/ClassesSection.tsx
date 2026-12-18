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
 *
 * 第三十九轮（P1 · bento 混排）：修 Slop Diagnostic tell ③ Feature-tile grid。
 * 原布局 = 5 列等大卡 ×9 + 1 张虚线「补位卡」→ 10 格完全等权，
 * 既没有主角（tell ③），补位卡本身又是典型模板元素（虚线框 + "敬请期待"）。
 * 本轮改为：
 *   - 前 2 个职业（剑星/守护星）**跨列大卡**（立绘更大、文字更大）→ 视觉主角
 *   - 其余 7 个职业按 **2/3/4 列阶梯**混排（不是统一 5 列）
 *   - 删除虚线「补位卡」：改用 SectionTitle 右侧的「全部职业 →」承担"更多"入口
 *     （DESIGN.md：不要用装饰性虚线框占位表达"未来内容"）
 *   - 拳星（未上线）保持弱化（opacity-70 + 待上线角标），但不再是"最后一张"
 *
 * 第四十轮（移动端尺寸统一）：bento 混排只保留在 md+ 桌面断点。
 * 移动端（grid-cols-2）下大卡 aspect-[4/3] + 小卡 aspect-[3/4] 导致
 * 同为 171px 宽却高度差 91px（171x171 vs 171x262），视觉像两张不同组件，
 * 且纵向被裁切的角色立绘更像「上传失败」。移动端改为 **9 张全部等尺寸**
 * （统一 aspect-[3/4]），网格从 2 列改 3 列使 9 张正好 3×3 收口，
 * 字号统一 text-h3；桌面端阶梯混排不变（md: 断点覆盖）。
 */
export function ClassesSection() {
  /* 阶梯跨度：前两张大卡各 6 列（桌面一行两张）；其余按 4/4/4 → 3/3/3/3 分配，
     使网格行高与卡片宽度不同时出现，避免 5 列等大栅格的均质感。 */
  const spans = [
    "md:col-span-6",
    "md:col-span-6",
    "md:col-span-4",
    "md:col-span-4",
    "md:col-span-4",
    "md:col-span-3",
    "md:col-span-3",
    "md:col-span-3",
    "md:col-span-3",
  ];
  /* 大卡（i<2）立绘更高、字号更大 —— 仅 md+ 生效 */
  const big = (i: number) => i < 2;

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

        {/* 移动端 3 列 → 9 张正好 3×3；md+ 回到 12 列 bento 混排 */}
        <div className="grid grid-cols-3 gap-3 md:grid-cols-12 md:gap-4">
          {classes.map((c, i) => {
            const isBig = big(i);
            return (
              <Reveal key={c.name} delay={(i % 5) * 80} className={spans[i]}>
                <a
                  href="#"
                  className={`group relative block h-full overflow-hidden rounded-xl border border-line bg-surface-2 transition-all duration-500 ease-out-expo hover:border-gold/50 motion-safe:hover:-translate-y-0.5 ${cardHover} ${
                    c.unreleased ? "opacity-70" : ""
                  }`}
                >
                  {/* 立绘 / 纹章（顶部对齐，下缘渐隐入卡底）
                      移动端统一 aspect-[3/4]；桌面端大卡 aspect-[4/3]、小卡 aspect-[3/4] */}
                  <div
                    className={`relative w-full overflow-hidden bg-[var(--c-overlay)] ${
                      isBig ? "aspect-[3/4] md:aspect-[4/3]" : "aspect-[3/4]"
                    }`}
                  >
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
                    <div className="absolute inset-0 bg-gradient-to-t from-[var(--c-portrait-fade)] via-[var(--c-portrait-fade-mid)] to-transparent" />
                    {c.unreleased && (
                      <span className="absolute right-2.5 top-2.5 rounded-full border border-line bg-[var(--c-overlay)] px-2 py-0.5 text-[10px] text-ink-faint backdrop-blur-sm">
                        待上线
                      </span>
                    )}
                  </div>
                  {/* 底部信息条：大卡的职业名更大、定位描述单独成行（桌面端） */}
                  <div
                    className={`relative -mt-9 px-4 pb-4 ${isBig ? "md:px-5 md:pb-5" : ""}`}
                  >
                    <p
                      className={`font-medium text-ink transition-colors group-hover:text-gold-soft ${
                        isBig ? "text-h3 md:text-h2" : "text-h3"
                      }`}
                    >
                      {c.name}
                    </p>
                    {/* 定位条：移动端窄卡（111px）内徽章与描述同行必然折行 →
                        改为「徽章与描述各自独占一行」，徽章不折行，描述 truncate；
                        md+ 恢复徽章 + 描述同行。 */}
                    <div
                      className={`mt-2 flex flex-col items-start gap-1.5 md:flex-row md:items-center md:gap-2 ${
                        isBig ? "md:mt-3" : ""
                      }`}
                    >
                      <span
                        className={`shrink-0 whitespace-nowrap rounded border bg-[var(--c-overlay)] px-2 py-0.5 text-[10px] backdrop-blur-sm ${roleTone[c.role]}`}
                      >
                        {c.role}
                      </span>
                      <span
                        className={`block max-w-full truncate text-[11px] text-ink-faint ${
                          isBig ? "md:inline" : ""
                        }`}
                      >
                        {c.desc}
                      </span>
                    </div>
                  </div>
                </a>
              </Reveal>
            );
          })}
        </div>

        {/* 「更多职业」入口：不再用虚线占位卡（模板元素），
            改为一行克制的引导 —— 指向 SectionTitle 的「全部职业 →」。 */}
        <Reveal delay={200}>
          <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-ink-faint">
            <GoldDiamond className="h-3 w-3 text-gold/40" />
            更多职业陆续开放 —— 点击「全部职业」查看完整列表
          </p>
        </Reveal>
      </div>
    </section>
  );
}
