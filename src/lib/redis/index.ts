/**
 * Redis 连接模块（单例）
 *
 * 遵循 plan.md §三 D2 决策：Redis 服务端会话。
 * globalThis 单例模式防止 HMR 时创建多个连接。
 */

import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL;

if (!REDIS_URL) {
  throw new Error("REDIS_URL not set — define in .env.local or runtime env");
}

const redis = new Redis(REDIS_URL);

// HMR 安全
const globals = globalThis as unknown as { __aion2_redis?: Redis };
if (!globals.__aion2_redis) {
  globals.__aion2_redis = redis;
}

export { redis };

/** 关闭连接（仅用于测试或优雅关闭） */
export async function closeRedis(): Promise<void> {
  await redis.quit();
  globals.__aion2_redis = undefined;
}
