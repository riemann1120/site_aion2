import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { MapExplorer } from "@/components/maps/MapExplorer";

export const metadata: Metadata = {
  title: "亚特雷亚地图 · 世界地图",
  description:
    "《永恒之塔2》亚特雷亚交互式世界地图：天族 Verteron / Eltnen / Poeta、魔族 Altgard / Morheim / Ishalgen 与深渊 Reshanta 八张地图，26,677 个标记——隐藏方块、巨石材料、传送点、采集点与命名首领，支持筛选、搜索与收集进度追踪。",
};

export default function MapsPage() {
  return (
    <>
      <main className="flex flex-1 flex-col">
        <MapExplorer />
      </main>
      <Footer />
    </>
  );
}
