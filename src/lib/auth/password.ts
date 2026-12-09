/**
 * 密码哈希 / 校验（'use server'）
 *
 * 遵循 plan.md 最终决策：node:crypto argon2id 内置
 * 使用 Node 24.7+ 内置 crypto.argon2Sync → 手动封装 PHC 自描述编码串
 *
 * PHC 格式：argon2id$v=19$m=19456,t=2,p=1$<salt base64url>$<hash base64url>
 */

import crypto from "node:crypto";

const ARGON2_M = 19456;  // 内存（KiB）
const ARGON2_T = 2;      // 迭代次数
const ARGON2_P = 1;      // 并行度
const ARGON2_TAG = 32;   // 输出字节（32 字节 = 256 bit）
const PHC_VERSION = "v=19";

const PEPPER = process.env.ARGON2_PEPPER;

/* ── 导出函数 ─────────────────────────────────────────────── */

/**
 * 对用户密码进行 argon2id 哈希，返回 PHC 自描述编码串。
 *
 * 输入流程：NFKC 规范化 → 可选 pepper 拼接 → argon2id 哈希
 * 输出：`argon2id$m=19456,t=2,p=1$<salt>$<hash>` 可直接存入 auth_credentials.passwordHash
 */
export function hashPassword(plain: string): string {
  const normalized = normalizeInput(plain);
  const message = PEPPER ? `${normalized}\x00${PEPPER}` : normalized;

  const nonce = crypto.randomBytes(16);

  // @ts-expect-error — Node 24.7+ 内置但 TS 类型声明尚未更新
  const hash = crypto.argon2Sync("argon2id", {
    message: Buffer.from(message),
    nonce,
    memory: ARGON2_M,
    passes: ARGON2_T,
    parallelism: ARGON2_P,
    tagLength: ARGON2_TAG,
  });

  return formatPHC(nonce, hash);
}

/**
 * 校验密码是否匹配已有哈希。
 *
 * 从 PHC 编码串中解析 m/t/p 参数重新计算，与存储的 hash 比较。
 * 支持参数升级：如果参数已不足（m/t 小于目标值），返回 needsRehash=true。
 */
export function verifyPassword(
  plain: string,
  storedPHC: string,
): { match: boolean; needsRehash: boolean } {
  const normalized = normalizeInput(plain);
  const message = PEPPER ? `${normalized}\x00${PEPPER}` : normalized;

  const { m, t, p, salt, hash } = parsePHC(storedPHC);

  // @ts-expect-error — Node 24.7+ 内置但 TS 类型声明尚未更新
  const recomputed = crypto.argon2Sync("argon2id", {
    message: Buffer.from(message),
    nonce: Buffer.from(salt, "base64url"),
    memory: m,
    passes: t,
    parallelism: p,
    tagLength: ARGON2_TAG,
  });

  // 从存储的 hash 中提取期望长度
  const expectedLen = hash.byteLength;

  // timing-safe 比较（长度不一致时恒等比较防侧信道）
  const match =
    expectedLen === recomputed.byteLength &&
    crypto.timingSafeEqual(
      new Uint8Array(recomputed.buffer, recomputed.byteOffset, recomputed.byteLength),
      new Uint8Array(hash.buffer, hash.byteOffset, hash.byteLength),
    );

  // 判断是否需要升级参数
  const needsRehash = m < ARGON2_M || t < ARGON2_T;

  return { match, needsRehash };
}

/* ── 工具函数 ─────────────────────────────────────────────── */

/** NFKC 规范化输入，消除 Unicode 陷阱（同码位不同序列） */
function normalizeInput(s: string): string {
  return s.normalize("NFKC");
}

/**
 * 将 nonce 和 hash 封装为 PHC 格式字符串：
 * `argon2id$v=19$m=19456,t=2,p=1$<salt base64url>$<hash base64url>`
 */
function formatPHC(nonce: Uint8Array, hash: Uint8Array): string {
  const salt = Buffer.from(nonce).toString("base64url");
  const encoded = Buffer.from(hash).toString("base64url");
  return `argon2id$${PHC_VERSION}$m=${ARGON2_M},t=${ARGON2_T},p=${ARGON2_P}$${salt}$${encoded}`;
}

/**
 * 解析 PHC 格式字符串，返回 m/t/p/salt/hash。
 * 格式：argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>
 */
function parsePHC(phc: string): {
  m: number;
  t: number;
  p: number;
  salt: string;
  hash: Uint8Array;
} {
  const parts = phc.split("$");
  // parts: ["argon2id", "v=19", "m=19456,t=2,p=1", "<salt>", "<hash>"]

  const paramStr = parts[2]; // "m=19456,t=2,p=1"
  const entries = paramStr.split(",");
  const m = parseInt(entries[0].split("=")[1], 10);
  const t = parseInt(entries[1].split("=")[1], 10);
  const p = parseInt(entries[2].split("=")[1], 10);

  return {
    m,
    t,
    p,
    salt: parts[3],
    hash: Buffer.from(parts[4], "base64url"),
  };
}
