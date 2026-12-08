import { dataVersion } from "@/data/content";
import { GoldDiamond } from "./icons";

const cols = [
  {
    title: "数据库",
    links: ["物品装备", "职业技能", "任务指南", "角色 · NPC", "副本首领"],
  },
  {
    title: "工具",
    links: ["构筑规划器", "裂隙计时器", "强化模拟器", "交互地图", "制造计算器"],
  },
  {
    title: "社区",
    links: ["国服情报", "测试周报", "攻略合集", "公会预登记", "创作者计划"],
  },
  {
    title: "关于",
    links: ["数据说明", "站点计划", "联系编辑", "免责声明"],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-line bg-abyss-deep">
      <div className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.6fr_repeat(4,1fr)] md:gap-x-10">
          {/* 品牌列（移动端通栏居中，桌面起恢复左对齐 1.6fr 列） */}
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center justify-center gap-2.5 md:justify-start">
              <GoldDiamond className="h-2.5 w-2.5" />
              <span className="leading-tight">
                <span className="block text-[15px] font-semibold tracking-wide">
                  永恒之塔2
                </span>
                <span className="block text-[10px] uppercase tracking-[0.28em] text-gold-soft/80">
                  Aion 2 · 国服资料站
                </span>
              </span>
            </div>
            <p className="mx-auto mt-4 max-w-xs text-center text-xs leading-relaxed text-ink-dim md:mx-0 md:text-left">
              国服首个 AI 陪伴垂直社区的起步——先做一家把数据做准、做新、做全的国服资料站。
            </p>
            <p className="mt-4 text-center font-mono text-[11px] text-ink-faint md:text-left">
              数据源：{dataVersion.source} · {dataVersion.version} · 更新于{" "}
              {dataVersion.updatedAt}
            </p>
          </div>
          {cols.map((c) => (
            <div key={c.title} className="text-center md:text-left">
              <p className="text-[11px] uppercase tracking-[0.25em] text-gold-soft/70">
                {c.title}
              </p>
              <ul className="mt-4 space-y-2.5">
                {c.links.map((l) => (
                  <li key={l}>
                    <a
                      href="#"
                      className="inline-block text-xs text-ink-dim transition-all duration-300 hover:translate-x-0.5 hover:text-ink focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60 motion-reduce:transition-none"
                    >
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col items-center gap-2 border-t border-line pt-6 text-center text-[11px] text-ink-faint md:flex-row md:items-center md:justify-between md:text-left">
          <p>
            © 2026 永恒之塔2 国服资料站 · 非官方玩家社区，未与 NCSOFT 关联。AION
            为 NCSOFT 旗下商标。
          </p>
          <p>当前页面为演示内容，正式数据以国服官方为准。</p>
        </div>
      </div>
    </footer>
  );
}
