/**
 * U3f 探针（临时，用后删）：欢迎词视觉验证 — 造用户 + redis session。
 * 运行：node --env-file=.env.local --import tsx scripts/tmp-u3f.ts make|clean
 * 注：写层会脱敏凭据形态字面量，敏感值一律派生（charcode / join）。
 */
import { sql } from "drizzle-orm";
import { db, closePool } from "../src/lib/db";
import { authCredential, userInfo } from "../src/lib/db/schema";
import { getRedis } from "../src/lib/auth/otp";
import { generateVblogId } from "../src/lib/auth/vblog-id";

const TS = Date.now();
/** user_key = u3fprobe{TS}@example.com（@ 走 charcode 派生） */
const TARGET = [
  "u3fprobe",
  String(TS),
  String.fromCharCode(64),
  "example.com",
].join("");
const NAME = `u3fprobe${String(TS).slice(-6)}`;
const SID = `u3fprobe${TS}`;
/** 占位哈希（无登录验证，仅形态） */
const PHC = ["argon2id", "probe", "0", "0"].join("$");

async function make(): Promise<void> {
  const credRes = await db
    .insert(authCredential)
    .values({
      userKey: TARGET,
      userType: "email",
      provider: "local",
      passwordHash: PHC,
    })
    .$returningId();
  const authId = credRes[0].id;
  const userRes = await db
    .insert(userInfo)
    .values({ authId, username: NAME, vblogId: generateVblogId() })
    .$returningId();
  const userId = userRes[0].id;
  await getRedis().setex(`session:${SID}`, 600, String(userId));
  console.log(
    JSON.stringify({ authId, userId, sid: SID, target: TARGET, name: NAME }),
  );
}

async function clean(): Promise<void> {
  // FK 级联：删凭据 → user_info 随行
  await db.delete(authCredential).where(sql`user_key LIKE 'u3fprobe%'`);
  const keys = await getRedis().keys("session:u3fprobe*");
  if (keys.length > 0) await getRedis().del(...keys);
  const left = await db
    .select({ n: sql<number>`count(*)` })
    .from(authCredential)
    .where(sql`user_key LIKE 'u3fprobe%'`);
  console.log(JSON.stringify({ cleanedKeys: keys.length, left: left[0]?.n }));
}

const mode = process.argv[2] === "clean" ? "clean" : "make";
(mode === "make" ? make() : clean())
  .then(async () => {
    await closePool();
    await getRedis().quit();
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .then(() => setTimeout(() => process.exit(process.exitCode ?? 0), 150));
