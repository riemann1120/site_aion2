/**
 * 请求元数据 — 客户端（浏览器）信息 / IP / 来源（U2f）。
 *
 * IP 取值链：x-forwarded-for 首段 → x-real-ip → null。
 *   本地直连 dev server 无代理头 → null；生产挂代理后为真值。
 * UA：原始 user-agent，截断 512（列宽）。
 */

import { headers } from "next/headers";
import type { LogSource } from "@/lib/db/schema";

export type RequestMeta = {
  /** 客户端 IP（IPv6 上限 45；取不到为 null） */
  ip: string | null;
  /** 客户端（浏览器）信息 — 原始 UA，截断 512 */
  userAgent: string | null;
  /** 来源 — 目前一律 web */
  source: LogSource;
};

const IP_MAX = 45;
const UA_MAX = 512;

/** 从当前请求上下文（Server Action / Route Handler）提取元数据。 */
export async function getRequestMeta(): Promise<RequestMeta> {
  const h = await headers();
  const xff = h.get("x-forwarded-for");
  const rawIp =
    xff?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "";
  const ua = h.get("user-agent") ?? "";
  return {
    ip: rawIp ? rawIp.slice(0, IP_MAX) : null,
    userAgent: ua ? ua.slice(0, UA_MAX) : null,
    source: "web",
  };
}
