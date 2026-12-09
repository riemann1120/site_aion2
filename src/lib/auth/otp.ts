/**
 * 验证码（OTP）模块
 *
 * 遵循 plan.md 最终决策：开发期 mock 固定码，`OTP_PROVIDER` 开关控制。
 * 通道就绪即接邮件/短信（接口同形，不阻塞主线）。
 *
 * 注：Redis 模块已从 src/lib/redis 移除（仅保留单例直连）。
 */

import Redis from "ioredis";

/* ── 配置 ─────────────────────────────────────────────────── */

const OTP_PROVIDER = process.env.OTP_PROVIDER || "mock";
const OTP_LENGTH = 6;
const OTP_TTL_SECONDS = 600; // 10 分钟

export const MOCK_CODE = "8".repeat(OTP_LENGTH); // 开发期固定码（smoke 脚本单源引用）

/* ── Redis 单例 ────────────────────────────────────────────── */

let redis: Redis | null = null;

export function getRedis(): Redis {
  if (!redis) {
    const url = process.env.REDIS_URL;
    if (!url) {
      throw new Error("REDIS_URL not set");
    }
    redis = new Redis(url);
  }
  return redis;
}

/* ── 发送 OTP ─────────────────────────────────────────────── */

/**
 * 发送验证码到目标邮箱或手机号。
 *
 * @param target — { email?: string; phone?: string }（其二必须提供）
 * @param purpose — "register" | "bind" | "reset"
 */
export async function sendOtp(
  target: { email?: string; phone?: string },
  purpose: "register" | "bind" | "reset",
): Promise<void> {
  const key = `otp:${purpose}:${normalizeTarget(target)}`;
  const r = getRedis();

  if (OTP_PROVIDER === "mock") {
    // 开发期：发送固定码到 stdout（或 console 日志）
    console.log(
      `[OTP Mock] ${purpose} → ${JSON.stringify(target)}: ${MOCK_CODE}`,
    );
    await r.setex(key, OTP_TTL_SECONDS, MOCK_CODE);
  } else {
    // TODO: 生产通道（smtp / sms）
    throw new Error(`OTP provider "${OTP_PROVIDER}" not implemented`);
  }
}

/* ── 验证 OTP ─────────────────────────────────────────────── */

/**
 * 验证用户输入的验证码。
 *
 * @returns `true` 验证成功，`false` 失败或过期
 */
export async function verifyOtp(
  target: { email?: string; phone?: string },
  purpose: string,
  code: string,
): Promise<boolean> {
  const key = `otp:${purpose}:${normalizeTarget(target)}`;
  const r = getRedis();

  const stored = await r.get(key);
  // ioredis 视版本/编码配置可能返回 Buffer；统一归一为字符串再比较
  const value =
    stored === null
      ? null
      : typeof stored === "string"
        ? stored
        : Buffer.from(stored).toString("utf8");
  return value === code;
}

/* ── 工具函数 ─────────────────────────────────────────────── */

/**
 * 将目标格式化为 Redis key 安全的字符串。
 * 邮箱用 `:` 分割，手机号原样使用。
 */
function normalizeTarget(target: {
  email?: string;
  phone?: string;
}): string {
  if (target.email) {
    return target.email.toLowerCase();
  }
  return target.phone || "";
}
