import { Nav } from "@/components/Nav";
import { CountdownStrip } from "@/components/CountdownStrip";
import { Hero } from "@/components/Hero";
import { NewsTicker } from "@/components/NewsTicker";
import { DatabaseSection } from "@/components/DatabaseSection";
import { ClassesSection } from "@/components/ClassesSection";
import { GearShowcase } from "@/components/GearShowcase";
import { ToolsSection } from "@/components/ToolsSection";
import { SeasonSection } from "@/components/SeasonSection";
import { Footer } from "@/components/Footer";

/**
 * 主页结构说明（参考站融合）：
 * - 骨架 ← 台服 aion2.dvg.cn：事件倒计时条 → Hero+大搜索 → 资料库(分类+数量) → 职业 → 装备
 * - 美术 ← aion2hub.com：深蓝黑 + 金属金、宽字距章节标题、大圆角细边卡片、金色徽章
 * - 数据呈现 ← 韩服 aion2.app：图标+数字统计行、数据版本戳、清爽分类
 */
export default function Home() {
  return (
    <>
      <Nav />
      <main className="flex-1">
        <CountdownStrip />
        <Hero />
        <NewsTicker />
        <DatabaseSection />
        <ClassesSection />
        <GearShowcase />
        <ToolsSection />
        <SeasonSection />
      </main>
      <Footer />
    </>
  );
}
