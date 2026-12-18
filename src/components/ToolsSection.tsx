import { tools } from "@/data/content";
import { Reveal } from "./Reveal";
import type { IconName } from "./icons";
import { Icon } from "./icons";
import { SectionTitle } from "./SectionTitle";

const badgeTone = {
  LIVE: "bg-jade/15 text-jade border-jade/30",
  HOT: "bg-ember/15 text-ember border-ember/30",
  NEW: "bg-azure/15 text-azure border-azure/30",
} as const;

/**
 * 工具区（aion2hub "The Arsenal / Forged for every Daeva" 口径）
 *
 * 第三十九轮（P1 · bento 混排）：修 Slop Diagnostic tell ③ Feature-tile grid。
 * 原布局 = 3 列等大卡 ×6（首末跨 2 列），中间 4 张权重完全相同，
 * 读起来是"6 个并列功能"，没有主次。本轮改为 **bento 混排**：
 *   - 构筑规划器（i=0）**跨 2 列 + 纵向大卡**（图左文右）→ 视觉主角
 *   - 裂隙计时器（i=1）**跨 2 列**（横向条形，与其他不同形）
 *   - 强化模拟器 / 资料数据库 / 交互地图 / 制造计算器 = 小卡，各占 1 列，
 *     但**高度与内容形态有差异**（icon 尺寸、描述行数、徽章位置不同）
 *   - 尾卡「制造计算器」收尾不跨列，避免首尾都是大卡的对称套路
 *
 * 纪律（DESIGN.md）：同一区块内卡片形态必须有变化；
 * 数字/参数用等宽；一屏内高强调（金）元素 ≤ 2 个 —— 这里只有首卡是金边。
 */
export function ToolsSection() {
  return (
    <section id="tools" className="border-y border-line/70 bg-surface/60">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-20">
        <Reveal>
          <SectionTitle
            kicker="The Arsenal"
            title="为每一位守护神锻造"
            desc="与数据解析同源的游戏数据——准确、快速、免费。"
            href="#"
            cta="全部工具"
          />
        </Reveal>

        {/* bento 网格：12 列基准 —— 首卡 8 列 + 次卡 4 列；第二排 4 张各 3 列 */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {tools.map((t, i) => {
            /* 主角卡：构筑规划器 —— 跨 8 列，纵向大卡，图左文右 */
            const hero = i === 0;
            /* 次主角：裂隙计时器 —— 跨 4 列，横向条形 */
            const bar = i === 1;
            /* 其余 4 张小卡 —— 各占 3 列 */
            const span = hero ? "md:col-span-8" : bar ? "md:col-span-4" : "md:col-span-3";

            return (
              <Reveal key={t.name} delay={i * 70} className={span}>
                <a
                  href="#"
                  className={`group relative flex h-full flex-col overflow-hidden rounded-xl border transition-all duration-500 ease-out-expo hover:border-gold/50 motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60 ${
                    hero
                      ? "border-gold/40 bg-surface-2 p-6 md:flex-row md:items-center md:gap-7 md:p-7"
                      : bar
                        ? "border-line bg-surface-2/70 p-5"
                        : "border-line bg-surface-2 p-5"
                  }`}
                >
                  {/* 图标区：主角卡大号方形徽记，次主角与普通卡用不同尺寸，避免 icon topper 套路 */}
                  <span
                    className={`flex shrink-0 items-center justify-center rounded-lg border border-line bg-[var(--c-overlay)] text-gold-soft transition-colors duration-300 group-hover:border-gold/50 ${
                      hero
                        ? "h-16 w-16 md:h-20 md:w-20"
                        : bar
                          ? "h-11 w-11"
                          : "h-10 w-10"
                    }`}
                  >
                    <Icon
                      name={t.icon as IconName}
                      className={hero ? "h-8 w-8 md:h-10 md:w-10" : bar ? "h-5 w-5" : "h-5 w-5"}
                    />
                  </span>

                  {/* 文本区 */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2.5">
                      <p
                        className={`text-h3 font-medium text-ink transition-colors group-hover:text-gold-soft ${
                          hero ? "font-semibold" : ""
                        }`}
                      >
                        {t.name}
                      </p>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] tracking-wider ${badgeTone[t.badge]}`}
                      >
                        {t.badge}
                      </span>
                    </div>
                    <p
                      className={`mt-1.5 leading-relaxed text-ink-dim ${
                        hero ? "max-w-xl text-sm" : "text-[13px]"
                      }`}
                    >
                      {t.desc}
                    </p>
                  </div>

                  {/* 行动提示：主角卡在右下角独立成行，小卡贴底 —— 位置差异也是形态差异 */}
                  <span
                    className={`shrink-0 text-xs text-ink-faint transition-colors group-hover:text-gold-soft ${
                      hero
                        ? "mt-4 md:mt-0 md:self-end md:whitespace-nowrap md:pl-6"
                        : "mt-auto pt-3"
                    }`}
                  >
                    {hero ? "进入规划器" : "进入"}
                    <span
                      aria-hidden
                      className="inline-block transition-transform duration-300 ease-out-expo group-hover:translate-x-0.5 motion-reduce:transition-none"
                    >
                      {" "}
                      →
                    </span>
                  </span>
                </a>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
