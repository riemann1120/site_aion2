/**
 * 呼吸区（P1 节奏）：全出血大图 + 一行大字报。
 * 打断中段内容区块的同色堆叠，给页面一个"换气"时刻。
 */
export function BreathBand() {
  return (
    <section className="relative overflow-hidden border-y border-line/70 bg-abyss">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/hero.avif"
        alt=""
        aria-hidden
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="absolute inset-0 bg-abyss/30" />
      <div className="absolute inset-0 bg-linear-to-b from-abyss via-transparent to-abyss" />
      <div className="relative mx-auto flex w-full max-w-4xl flex-col items-center px-4 py-24 text-center md:px-6 md:py-32">
        <p className="text-[11px] font-semibold uppercase tracking-[0.4em] text-gold-soft/80">
          Data is Truth
        </p>
        {/* P2：字阶 token text-band（30→48px 流式，字重 700 由 token 提供） */}
        <h2 className="mt-5 text-band tracking-wide text-ink">
          数据源自游戏客户端
          <br className="hidden md:block" />
          逐版本同步，官方可溯源
        </h2>
        <p className="mt-5 max-w-xl text-sm font-light leading-relaxed text-ink-dim">
          每一个属性、每一处来源、每一个节点——我们只做转录与校验，不做创作。
        </p>
      </div>
    </section>
  );
}
