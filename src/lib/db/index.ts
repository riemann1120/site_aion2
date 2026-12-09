/**
 * MySQL 连接池（promise 版）
 *
 * 遵循 plan.md §三 D3：mysql2 + Drizzle ORM。
 * globalThis 单例模式防止 HMR 时创建多个连接池（Next.js 开发服务器热重载）。
 */

import mysql from "mysql2/promise";
import type { PoolConnection as PcConn } from "mysql2";
import { drizzle } from "drizzle-orm/mysql2";
import * as schema from "./schema";

/** mysql2 promise pool 的 'connection' 回调参数实际是 PoolConnection（callback 版），
 *  须 .promise() 取 promise wrapper。类型上 PoolConnection 无 .promise()，故 cast。 */
type PromiseConn = PcConn & { promise(): { query(sql: string): Promise<unknown> } };

// ── 连接池（全局单例）─────────────────────────────────────

const CONNECTION_URL = process.env.DATABASE_URL;

if (!CONNECTION_URL) {
  throw new Error(
    "DATABASE_URL not set — define in .env.local or runtime env",
  );
}

/** mysql2 promise 连接池（单 URL 形式，连接数由 mysql2 内部管理）
 *  allowPublicKeyRetrieval：caching_sha2_password（MySQL 8 默认插件，生产 aion2_app）
 *  冷缓存握手需 RSA 公钥，非 TLS 检索默认禁 → 显式开（内网可接受；根治 = TLS 或 serverPublicKey）。 */
const pool = mysql.createPool(`${CONNECTION_URL}${CONNECTION_URL.includes("?") ? "&" : "?"}allowPublicKeyRetrieval=true`);

// 封装全局唯一连接池实例（HMR 安全）
const globals = globalThis as unknown as {
  __aion2_pool?: mysql.Pool;
  __aion2_drizzle?: ReturnType<typeof drizzle>;
};

if (!globals.__aion2_pool) {
  globals.__aion2_pool = pool;
  // U2f：session 时区钉到 UTC+8 —— 列默认 CURRENT_TIMESTAMP(3)（= MySQL now()）
  // 与裸 SQL 均落北京墙钟。pool.on("connection") 回调的 conn 是 PoolConnection
  // （非 promise wrapper），须 conn.promise() 取 promise 版再 query。
  pool.on("connection", (rawConn) => {
    const conn = rawConn as unknown as PromiseConn;
    conn
      .promise()
      .query("SET time_zone = '+08:00'")
      .then(() => {})
      .catch((err: unknown) => {
        console.error("[db] SET time_zone failed:", err);
      });
  });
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
