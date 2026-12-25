/**
 * UTC+8（CST）时间约定 — U2f。
 *
 * 约定（探针实证，见 user_system.md U2f）：
 *   - 库内全部时间列 = datetime(3)，**存的字面量 = UTC+8（北京时间）墙钟**，
 *     与服务器 / 客户端时区无关（DATETIME 字面量直通；TIMESTAMP 会随 session tz 漂移）。
 *   - 应用侧 Date 用「伪 UTC」表示：Date 的 UTC 部分 = 北京墙钟。
 *     drizzle mysql-core 写入走 toISOString、读回补 "Z"，恰好原样往返。
 *   - 展示 / 日志格式化一律 fmtCst（getUTC* 家族）；
 *     勿用 toLocaleString / getHours —— 宿主时区会再偏一次。
 *   - 连接池钩子（lib/db/index.ts）把 session time_zone 钉到 '+08:00'，
 *     列默认值 CURRENT_TIMESTAMP(3)（= MySQL now()）亦落北京墙钟。
 */

/** UTC+8 偏移（毫秒） */
export const CST_OFFSET_MS = 8 * 3600 * 1000;

/** 当前时刻 → 伪 UTC Date（UTC 部分 = 北京墙钟）；所有显式入库时间用它。 */
export function nowCst(): Date {
  return new Date(Date.now() + CST_OFFSET_MS);
}

/** 伪 UTC Date → 'YYYY-MM-DD HH:MM:SS'（北京墙钟；展示 / 日志用）。 */
export function fmtCst(d: Date): string {
  return d.toISOString().slice(0, 19).replace("T", " ");
}

/** 伪 UTC Date → 'MM-DD HH:MM'（论坛列表紧凑时间列）。 */
export function fmtCstShort(d: Date): string {
  return d.toISOString().slice(5, 16).replace("T", " ");
}
