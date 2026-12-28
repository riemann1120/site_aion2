/**
 * 活动系统种子数据（本地开发用；幂等，按 slug upsert）— 2026-12-28。
 *
 * 用法：npm run seed:events
 *   （node --env-file=.env.local --import tsx scripts/seed-events.ts）
 *
 * 约定：
 *   - 数据定义在 scripts/seed-events-data.ts（单一数据源，线上部署包共用）；
 *   - 按 slug 幂等：重复执行 = 覆盖为数据源定义的内容（后台改过的数据会被覆盖，
 *     仅用于本地初始化/演示）；线上请用 `npm run backfill:events`（只补缺不覆盖）。
 */

import { db, closePool } from "../src/lib/db";
import { eventActivity, eventNews } from "../src/lib/db/schema";
import { activities, news } from "./seed-events-data";

async function main(): Promise<void> {
  for (const row of activities) {
    await db
      .insert(eventActivity)
      .values(row)
      .onDuplicateKeyUpdate({ set: row });
  }
  console.log(`[seed:events] event_activity upserted: ${activities.length}`);

  for (const row of news) {
    await db.insert(eventNews).values(row).onDuplicateKeyUpdate({ set: row });
  }
  console.log(`[seed:events] event_news upserted: ${news.length}`);
}

main()
  .catch((e: unknown) => {
    console.error("[seed:events] failed:", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
