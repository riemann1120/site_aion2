import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { NavPath } from "@/components/NavPath";
import { EventsContent } from "@/components/events/EventsContent";
import { EventsSkeleton } from "@/components/events/EventsSkeleton";

export const metadata: Metadata = {
  title: "活动与新闻 · 永恒之塔2 国服资料站",
  description:
    "《永恒之塔2》国服站内运营活动与官方新闻汇总：捏脸大赛、升级攻略赛、时装秀等站内活动按期轮换；版本公告、维护通知与官方动态按时间归档。",
};

/**
 * /events — 活动与新闻（单页两板块）。
 * 壳静态；数据在 Suspense 槽内查库（events_system.md）。
 */
export default function EventsPage() {
  return (
    <>
      <NavPath path="/events" />
      <main className="flex flex-1 flex-col">
        <Suspense fallback={<EventsSkeleton />}>
          <EventsContent />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
