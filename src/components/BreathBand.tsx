/**
 * 呼吸区（全出血大图 + 一行大字报）。
 * 打断中段内容区块的同色堆叠，给页面一个"换气"时刻。
 *
 * ── 使用约束（第三十九轮 P2 · Slop Diagnostic tell ⑧ Center stack）────────
 *
 * 本组件是**全站唯一的"居中大字报"表面**。它本身没有问题，问题在**被复制**：
 * 一旦每个长页面中间都插一条居中大字报，就会变成"每页中间插一条居中标语"
 * 的 AI 模板套路（tell ⑧ Center stack 从单点问题升级为全站套路）。
 *
 * 规则：
 *   1. **全站 ≤ 1–2 处**。当前仅首页 1 处（`src/app/page.tsx`）。
 *      新页面需要节奏变化时，**优先**用明暗分区带（bg-abyss-deep / bg-surface/60
 *      + border-y）或区块形态切换，不要复制本组件。
 *   2. 本组件是**首页专属的**（首页是"品牌 + 资料入口"的门面页，需要一处呼吸）；
 *      微博/个人页/话题页/详情页等**社交流与工具流**不要使用 —— 那里需要的是
 *      信息密度，不是标语。
 *   3. `text-band` 字阶**仅供本组件**（globals.css token 注释已注明）。
 *      章节标题用 `text-h2`，主标题用 `text-hero`，不要挪用 text-band。
 *   4. 若确实需要第二处，请**换一种表面**（如横向引言条、左对齐引文），
 *      而不是复制本组件的居中大字报。
 *
 * 参见 `DESIGN.md`（Layout 节「区块节奏」与 Do's and Don'ts）与
 * `docs/slop-diagnostic-2026-12-18.md` P2 条目。
 */
export function BreathBand() {
  return (
    <section className="relative overflow-hidden border-y border-line/70 bg-abyss">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/keyart/home-breath.webp"
        alt=""
        aria-hidden
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      {/* 文字遮罩（第四十三轮）：
          底图为天空之城（明亮），文字行所在处背景亮暗横跨两极 → 小字对比度
          在亮处跌到 4.16（浅色）/ 1.33（深色），未达 WCAG AA。
          改用「中心椭圆遮罩 + 上下渐隐」：文字区始终有稳定底色。
          上下渐隐走专用令牌 --c-band-fade-*（浅色下是半透明纸白），
          不用 bg-abyss —— 浅色主题的 abyss 就是米白，实色渐隐会在
          图片与页面底之间切出一条水平硬边。 */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_82%_74%_at_50%_50%,var(--c-band-scrim),transparent_86%)]" />
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(to bottom, var(--c-band-fade-top), var(--c-band-fade-mid) 42%, var(--c-band-fade-bottom))`,
        }}
      />
      <div className="relative mx-auto flex w-full max-w-4xl flex-col items-center px-4 py-24 text-center md:px-6 md:py-32">
        <p className="text-[11px] font-semibold uppercase tracking-[0.4em] text-[var(--c-band-accent)]">
          Data is Truth
        </p>
        {/* P2：字阶 token text-band（30→48px 流式，字重 700 由 token 提供）
            —— text-band 仅用于本组件（见文件头约束 3）。 */}
        <h2 className="mt-5 text-band tracking-wide text-ink">
          数据源自游戏客户端
          <br className="hidden md:block" />
          逐版本同步，官方可溯源
        </h2>
        <p className="mt-5 max-w-xl text-sm font-light leading-relaxed text-ink/85">
          每一个属性、每一处来源、每一个节点——我们只做转录与校验，不做创作。
        </p>
      </div>
    </section>
  );
}
