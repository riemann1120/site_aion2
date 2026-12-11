import { Suspense } from "react";
import { getUserById } from "@/lib/auth/dal";
import { extraAvatar } from "@/lib/auth/extra";
import type { UserInfoExtra } from "@/lib/auth/extra";
import { getSessionUserId } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/db/schema";
import { Nav } from "@/components/Nav";
import { CountdownStrip } from "@/components/CountdownStrip";
import { Hero } from "@/components/Hero";
import { NewsTicker } from "@/components/NewsTicker";
import { DatabaseSection } from "@/components/DatabaseSection";
import { ClassesSection } from "@/components/ClassesSection";
import { BreathBand } from "@/components/BreathBand";
import { GearShowcase } from "@/components/GearShowcase";
import { ToolsSection } from "@/components/ToolsSection";
import { SeasonSection } from "@/components/SeasonSection";
import { Footer } from "@/components/Footer";

/**
 * 主页结构说明（参考站融合）：
 * - 骨架 ← 台服 aion2.dvg.cn：事件倒计时条 → Hero+大搜索 → 资料库(分类+数量) → 职业 → 装备
 * - 美术 ← aion2hub.com：深蓝黑 + 金属金、宽字距章节标题、大圆角细边卡片、金色徽章
 * - 数据呈现 ← 韩服 aion2.app：图标+数字统计行、数据版本戳、清爽分类
 * - P1 节奏：分区 py-16/20 + 明暗分区带 + 职业区与装备区之间一个全出血呼吸区
 */
/** 登录态槽（U2c）：cookie → session → 用户行；Suspense 流式，壳保持静态。 */
async function HomeNav() {
  const uid = await getSessionUserId();
  const row = uid ? await getUserById(uid) : null;
  const user: SessionUser | null = row
    ? {
        id: row.id,
        username: row.username,
        vblogId: row.vblogId,
        role: row.role as SessionUser["role"],
        status: row.status as SessionUser["status"],
        avatar: extraAvatar(row.extra as UserInfoExtra | null | undefined),
        securityEmail: row.securityEmail ?? null,
      }
    : null;
  return <Nav user={user} />;
}

export default function Home() {
  return (
    <>
      <Suspense fallback={<Nav user={null} />}>
        <HomeNav />
      </Suspense>
      <main className="flex-1">
        <CountdownStrip />
        <Hero />
        <NewsTicker />
        <DatabaseSection />
        <ClassesSection />
        <BreathBand />
        <GearShowcase />
        <ToolsSection />
        <SeasonSection />
      </main>
      <Footer />
    </>
  );
}