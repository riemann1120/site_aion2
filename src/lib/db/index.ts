/**
 * MySQL 连接池（promise 版）
 *
 * 遵循 plan.md §三 D3：mysql2 + Drizzle ORM。
 * globalThis 单例模式防止 HMR 时创建多个连接池（Next.js 开发服务器热重载）。
 */

import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import * as schema from "./schema";

// ── 连接池（全局单例）─────────────────────────────────────

const CONNECTION_URL = process.env.DATABASE_URL;

if (!CONNECTION_URL) {
  throw new Error(
    "DATABASE_URL not set — define in .env.local or runtime env",
  );
}

/** mysql2 promise 连接池（单 URL 形式，连接数由 mysql2 内部管理） */
const pool = mysql.createPool(CONNECTION_URL);

// 封装全局唯一连接池实例（HMR 安全）
const globals = globalThis as unknown as {
  __aion2_pool?: mysql.Pool;
  __aion2_drizzle?: ReturnType<typeof drizzle>;
};

if (!globals.__aion2_pool) {
  globals.__aion2_pool = pool;
}

/** Drizzle ORM 客户端（mysql2 dialect，mode = "mysql"） */
export const db = drizzle(globals.__aion2_pool, { schema, mode: "default" });

/* ── 工具函数 ─────────────────────────────────────────────── */

/**
 * 关闭连接池（仅用于测试或优雅关闭）。
 * 生产环境不需要调用——Next.js 进程结束时 OS 会自动回收。
 */
export async function closePool(): Promise<void> {
  await pool.end();
  globals.__aion2_pool = undefined;
  globals.__aion2_drizzle = undefined;
}
