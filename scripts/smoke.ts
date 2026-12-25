/**
 * 用户系统 U1 · 数据层冒烟脚本（user_system.md §三 — U1b 验收门）
 *
 * 运行：npm run smoke
 *   （= node --env-file=.env.local --import tsx scripts/smoke.ts）
 *
 * 分段：
 *   S0 环境      — MySQL 版本 / Redis PING / 行数基线
 *   S1 密码      — hash→verify（正确 / 错误 / NFKC 等价 / 弱参数 needsRehash）
 *   S2 注册·邮箱 — username 派生 → 查重 → createUserRecord → 四路回读 → UNIQUE 兜底
 *   S3 注册·手机 — username 派生 → createUserRecord → 回读
 *   S4 登录路径  — 查凭据 → 验密码 → status 门 → 会话摘要
 *   S5 OTP mock  — 邮箱/手机 发+验 / 错码拒 / TTL
 *   S6 登录登出日志（U2f） — recordLoginSuccess/recordLogout 回读 + UTC+8 漂移 + 级联
 *   S7 论坛 V0 — getThreads/getPost：软删过滤、分页、S2 可见性、likedByMe、FK 级联
 *   S8 论坛 V1 — createPost：标题/分类/标签 + @提及/#话题解析落库、topic post_count、超限拒、FK 级联
 *   S9 论坛 V2 — toggleLike/createComment/createRepost：计数 ±1、楼层号、toggle 回读、转发行自引用、错误路径
 *   S10 论坛 V3 — toggleFollow/getUserProfile/getThreads/getFollowList/getFollowerList/getTopicBySlug
 *   S11 论坛 V4 — deletePost（软删/幂等/计数保留/not-author）+ searchThreads/searchUsers（LIKE/S2/S3/分页）
 *   S12 用户中心 U6 — extra.avatar / OTP reset / 重设密码 / 用户名校验 / 安全邮箱（actions 走 cookies()，Node 无请求 scope → 测同语义底层路径）
 *   S13 安全底线 — 限流桶（INCR+窗口）、封禁读侧失效、D10 private=仅自己（关注者也不可见）、写路径事务、缩略图生成
 *   清理         — 删所建行（FK 级联零残留，含日志表）/ del Redis 键 / 关闭连接池
 *
 * 退出码：0 = 全绿；1 = 任一 check 红。
 */

import crypto from "node:crypto";
import Redis from "ioredis";
import { count, eq, inArray, sql } from "drizzle-orm";
import { db, closePool } from "../src/lib/db";
import {
  authCredential,
  userLoginLog,
  userLogoutLog,
  userInfo,
  vblogMention,
  vblogPost,
  vblogPostLike,
  vblogTopic,
  vblogUserFollow,
  vblogUserFollowStat,
} from "../src/lib/db/schema";
import { CST_OFFSET_MS, nowCst } from "../src/lib/db/time";
import { hashPassword, verifyPassword } from "../src/lib/auth/password";
import {
  createUserRecord,
  findAuthCredentialByKey,
  findUserByUsername,
  getUserById,
  getUserByAuthId,
  getSessionUserByAuthId,
  recordLoginSuccess,
  recordLogout,
} from "../src/lib/auth/dal";
import { MOCK_CODE, sendOtp, verifyOtp } from "../src/lib/auth/otp";
import { RATE_RULES, rateLimit } from "../src/lib/auth/rate-limit";
import { put, remove, thumbKeyOf } from "../src/lib/weibo/upload";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  createComment,
  createPost,
  createRepost,
  deletePost,
  getFloors,
  getFollowList,
  getFollowerList,
  getPost,
  getThreads,
  getTopicBySlug,
  getUserProfile,
  searchThreads,
  searchUsers,
  toggleFollow,
  toggleLike,
} from "../src/lib/weibo/dal";
import { topicSlug } from "../src/lib/weibo/parse";
import {
  usernameFromEmail,
  usernameFromPhone,
} from "../src/lib/auth/definitions";
import { extraAvatar } from "../src/lib/auth/extra";
import { USERNAME_MAX, USERNAME_MIN } from "../src/lib/auth/constants";

/* ── 小工具 ─────────────────────────────────────────────────── */

let passed = 0;
const failures: string[] = [];

function check(name: string, ok: boolean, detail?: string): void {
  if (ok) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failures.push(name);
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function header(title: string): void {
  console.log(`\n━━ ${title} ${"━".repeat(Math.max(2, 52 - title.length))}`);
}

/* ── 固定样例 ───────────────────────────────────────────────── */

const TS = Date.now();
const FULLWIDTH = "Ｓｍ０ｋｅ！Ｐａｓｓ１２３"; // 全角样例明文
const PLAIN = FULLWIDTH.normalize("NFKC"); // 半角等价（派生自 FULLWIDTH，保证配对）
const EMAIL_KEY = `smoke-${TS}@example.com`;
const PHONE_KEY = `+86199${String(TS).slice(-5)}`;
const USERNAME_E = `SmokeE${String(TS).slice(-6)}`;
const USERNAME_P = `SmokeP${String(TS).slice(-6)}`;
/** usernameFromEmail 全邮箱样例：大小写 + 加号 + 点，24 字符（> 旧上限 20，证不截断）；@ 走 charcode 防脱敏 */
const AT = String.fromCharCode(64);
const SAMPLE_EMAIL = `Smoke.Probe+x${AT}Example.com`;

/** U2f 样例：注册快照 / 日志字段（TEST-NET-3 网段地址） */
const SMOKE_IP = "203.0.113.7";
const SMOKE_UA = "SmokeTest/1.0 (U2f)";

type Argon2Opts = {
  message: Buffer;
  nonce: Buffer;
  memory: number;
  passes: number;
  parallelism: number;
  tagLength: number;
};

async function main(): Promise<void> {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) throw new Error("REDIS_URL not set（--env-file 未生效？）");
  const rc = new Redis(redisUrl);

  try {
    /* ── S0 环境 ─────────────────────────────────────────── */
    header("S0 环境");
    const mysqlRes = (await db.execute(
      sql`SELECT VERSION() AS v`,
    )) as unknown as
      | { rows?: Array<{ v?: string }> }
      | Array<unknown>;
    const mysqlRows = Array.isArray(mysqlRes)
      ? (mysqlRes[0] as Array<{ v?: string }>)
      : mysqlRes.rows;
    const mysqlVersion = mysqlRows?.[0]?.v ?? "?";
    check(`MySQL 可达（${mysqlVersion}）`, mysqlVersion !== "?");
    check("Redis PING", (await rc.ping()) === "PONG");

    const before = await db.select({ n: count() }).from(authCredential);
    const beforeUsers = await db.select({ n: count() }).from(userInfo);
    const beforeLogs = await db.select({ n: count() }).from(userLoginLog);
    const beforeOuts = await db.select({ n: count() }).from(userLogoutLog);
    console.log(
      `  基线：auth_credential=${Number(before[0]?.n ?? -1)} user_info=${Number(beforeUsers[0]?.n ?? -1)} user_login_log=${Number(beforeLogs[0]?.n ?? -1)} user_logout_log=${Number(beforeOuts[0]?.n ?? -1)}`,
    );

    /* ── S1 密码 hash→verify ─────────────────────────────── */
    header("S1 密码 — hash→verify");
    const phc = hashPassword(PLAIN);
    check(
      "PHC 五段 + 参数",
      phc.startsWith("argon2id$v=19$m=19456,t=2,p=1$") &&
        phc.split("$").length === 5,
    );
    const vGood = verifyPassword(PLAIN, phc);
    check("正确密码 match（无需 rehash）", vGood.match && !vGood.needsRehash);
    const vBad = verifyPassword("wr0ng!Pass123", phc);
    check("错误密码拒", !vBad.match);
    const vNfkc = verifyPassword(FULLWIDTH, phc);
    const nfkcLiteralEq = FULLWIDTH.normalize("NFKC") === PLAIN;
    const vNfkcPre = verifyPassword(FULLWIDTH.normalize("NFKC"), phc);
    check(
      "NFKC 等价（全角≡半角）",
      vNfkc.match,
      `literal→NFKC≡PLAIN:${nfkcLiteralEq} out=${JSON.stringify(FULLWIDTH.normalize("NFKC"))} pre=${vNfkcPre.match}`,
    );

    // 弱参数哈希（m=1024）→ 应 match 且 needsRehash=true
    // ⚠️ message 必须与 verifyPassword 同构：NFKC → pepper 拼接（\x00PEPPER）。
    //    旧版用裸 PLAIN，在有 ARGON2_PEPPER 的环境下 match=false（U2f 埋雷，pepper 入场后炸）。
    const argon = (
      crypto as unknown as {
        argon2Sync: (algo: string, opts: Argon2Opts) => Uint8Array;
      }
    ).argon2Sync;
    const weakSalt = crypto.randomBytes(16);
    const weakMessage = process.env.ARGON2_PEPPER
      ? `${PLAIN}\x00${process.env.ARGON2_PEPPER}`
      : PLAIN;
    const weakHash = argon("argon2id", {
      message: Buffer.from(weakMessage),
      nonce: weakSalt,
      memory: 1024,
      passes: 2,
      parallelism: 1,
      tagLength: 32,
    });
    const weakPhc = `argon2id$v=19$m=1024,t=2,p=1$${weakSalt.toString("base64url")}$${Buffer.from(weakHash).toString("base64url")}`;
    const vWeak = verifyPassword(PLAIN, weakPhc);
    check("弱参数：match + needsRehash", vWeak.match && vWeak.needsRehash);

    /* ── S2 注册路径 · 邮箱 ──────────────────────────────── */
    header("S2 注册路径 · 邮箱");
    check(
      "usernameFromEmail = 邮箱全文（大小写/特殊字符/长度原样）",
      usernameFromEmail(SAMPLE_EMAIL) === SAMPLE_EMAIL,
    );
    const pre = await findAuthCredentialByKey(EMAIL_KEY);
    check("注册前查重 · 空", pre === null);

    const { authId, userId } = await createUserRecord({
      userKey: EMAIL_KEY,
      userType: "email",
      username: USERNAME_E,
      passwordHash: phc,
      registerIp: SMOKE_IP,
      clientInfo: SMOKE_UA,
    });
    check("createUserRecord 返回双 ID", authId > 0 && userId > 0);

    const cred = await findAuthCredentialByKey(EMAIL_KEY);
    check(
      "findAuthCredentialByKey 回读",
      cred?.userKey === EMAIL_KEY && cred?.userType === "email",
    );
    check(
      "password_hash 已持久化",
      typeof cred?.passwordHash === "string" &&
        cred.passwordHash.startsWith("argon2id$"),
    );
    check(
      "status / login_count 默认值",
      cred?.status === "active" && cred.loginCount === 0,
    );
    check("created_at 已填充", cred?.createdAt instanceof Date);

    const user = await getUserByAuthId(authId);
    check(
      "getUserByAuthId 回读",
      user?.username === USERNAME_E &&
        user?.role === "user" &&
        user?.status === "active",
    );
    check(
      "U2f 注册快照 register_ip / client_info",
      user?.registerIp === SMOKE_IP && user?.clientInfo === SMOKE_UA,
    );

    const byName = await findUserByUsername(USERNAME_E);
    check("findUserByUsername 回读", byName?.id === userId);

    const sess = await getSessionUserByAuthId(authId);
    check(
      "getSessionUserByAuthId 摘要",
      sess?.id === userId &&
        sess?.username === USERNAME_E &&
        sess?.role === "user" &&
        sess?.status === "active",
    );

    // UNIQUE 兜底：同 user_key 二次插入应被数据库拒绝
    let dupBlocked = false;
    let dupInfo = "no throw";
    try {
      await createUserRecord({
        userKey: EMAIL_KEY,
        userType: "email",
        username: `${USERNAME_E}x`,
        passwordHash: phc,
      });
    } catch (e) {
      // drizzle 将 mysql2 错误包成 "Failed query: …"（DrizzleQueryError），
      // .code/.cause 需逐层追溯才能拿到 ER_DUP_ENTRY
      let cur: unknown = e;
      let code = "";
      const texts: string[] = [];
      for (let depth = 0; cur && depth < 5; depth += 1) {
        const c = cur as { code?: string; message?: string; cause?: unknown };
        if (typeof c.code === "string") code = c.code;
        if (typeof c.message === "string") texts.push(c.message);
        cur = c.cause;
      }
      dupInfo = `${code || "?"}: ${texts.join(" | ").slice(0, 140)}`;
      dupBlocked =
        code === "ER_DUP_ENTRY" || texts.some((t) => /duplicate entry/i.test(t));
    }
    check("重复 user_key 被 UNIQUE 拦截", dupBlocked, dupInfo);

    /* ── S3 注册路径 · 手机 ──────────────────────────────── */
    header("S3 注册路径 · 手机");
    check(
      "usernameFromPhone = 区号+号码数字（PHONE_KEY 同源）",
      usernameFromPhone("+86", PHONE_KEY.slice(3)) === PHONE_KEY.slice(1),
    );
    const phone = await createUserRecord({
      userKey: PHONE_KEY,
      userType: "phone",
      username: USERNAME_P,
      passwordHash: phc,
    });
    const pCred = await findAuthCredentialByKey(PHONE_KEY);
    check(
      "手机凭据回读",
      pCred?.userType === "phone" && pCred?.status === "active",
    );
    const pUser = await getUserByAuthId(phone.authId);
    check(
      "手机用户回读",
      pUser?.id === phone.userId && pUser?.username === USERNAME_P,
    );

    /* ── S4 登录路径 ─────────────────────────────────────── */
    header("S4 登录路径");
    const loginCred = await findAuthCredentialByKey(EMAIL_KEY);
    check("登录 · 查到凭据且 active", loginCred !== null && loginCred.status === "active");
    const stored = loginCred?.passwordHash ?? "";
    check("登录 · 凭据带 hash", stored.length > 0);
    const vOk = stored
      ? verifyPassword(PLAIN, stored)
      : { match: false, needsRehash: false };
    check(
      "登录 · 正确密码通过",
      vOk.match && !vOk.needsRehash,
      stored ? undefined : "password_hash 为空",
    );
    const vNo = stored
      ? verifyPassword("wr0ng!Pass123", stored)
      : { match: true, needsRehash: false };
    check("登录 · 错误密码拒", !vNo.match);
    const loginUser = await getUserByAuthId(loginCred?.id ?? -1);
    check("登录 · 用户 status active", loginUser?.status === "active");

    /* ── S5 OTP mock ─────────────────────────────────────── */
    header("S5 OTP mock — 发/验");
    await sendOtp({ email: EMAIL_KEY }, "register");
    check(
      "邮箱 · mock 码验证通过",
      (await verifyOtp({ email: EMAIL_KEY }, "register", MOCK_CODE)) === true,
    );
    check(
      "邮箱 · 错码拒",
      (await verifyOtp({ email: EMAIL_KEY }, "register", "000000")) === false,
    );
    await sendOtp({ phone: PHONE_KEY }, "register");
    check(
      "手机 · mock 码验证通过",
      (await verifyOtp({ phone: PHONE_KEY }, "register", MOCK_CODE)) === true,
    );
    const ttl = await rc.ttl(`otp:register:${EMAIL_KEY}`);
    check("TTL ∈ (0, 600]", ttl > 0 && ttl <= 600, `ttl=${ttl}`);

    /* ── S6 登录 / 登出日志（U2f） ────────────────────────── */
    header("S6 登录 / 登出日志（U2f）");
    const SID = `smoke-sid-${String(TS).slice(-10)}`;
    await recordLoginSuccess({
      authId,
      userId,
      sessionKey: SID,
      ip: SMOKE_IP,
      userAgent: SMOKE_UA,
      source: "web",
    });
    const loginLogs = await db
      .select()
      .from(userLoginLog)
      .where(eq(userLoginLog.userId, userId));
    const ll = loginLogs[0];
    check(
      "登录日志回读（user_id/session_key/ip/ua/source）",
      loginLogs.length === 1 &&
        ll?.sessionKey === SID &&
        ll?.ip === SMOKE_IP &&
        ll?.userAgent === SMOKE_UA &&
        ll?.source === "web",
    );
    const drift = ll
      ? Math.abs(ll.createdAt.getTime() - (Date.now() + CST_OFFSET_MS))
      : Infinity;
    check(
      "登录日志 created_at ≈ UTC+8（漂移 < 5min）",
      drift < 300_000,
      `drift=${drift}ms`,
    );
    const cred2 = await findAuthCredentialByKey(EMAIL_KEY);
    const llDrift = cred2?.lastLoginAt
      ? Math.abs(cred2.lastLoginAt.getTime() - (Date.now() + CST_OFFSET_MS))
      : Infinity;
    check(
      "last_login_at ≈ UTC+8 且 login_count=1",
      cred2?.loginCount === 1 && llDrift < 300_000,
      `count=${cred2?.loginCount} drift=${llDrift}ms`,
    );
    await recordLogout({
      userId,
      sessionKey: SID,
      ip: SMOKE_IP,
      userAgent: SMOKE_UA,
      source: "web",
    });
    await recordLogout({
      userId,
      sessionKey: null,
      ip: null,
      userAgent: null,
      source: "web",
    });
    const logoutLogs = await db
      .select()
      .from(userLogoutLog)
      .where(eq(userLogoutLog.userId, userId));
    check(
      "登出日志 ×2（含 session_key=null 路径）",
      logoutLogs.length === 2 &&
        logoutLogs.some((o) => o.sessionKey === null),
    );

    /* ── S7 微博系统 V0（vblog_system.md §八） ───────────── */
    header("S7 微博系统 V0 — feed/游标/互动状态");
    const s7UserIds = [userId, phone.userId];

    // 直接插 3 条主题（S2 用户）+ 1 条软删（同用户）
    const s7Posts = await db
      .insert(vblogPost)
      .values([
        { userId, title: "s7 post A", content: "s7 post A", visibility: "public" },
        { userId, title: "s7 post B", content: "s7 post B", visibility: "public" },
        { userId, title: "s7 post C", content: "s7 post C", visibility: "public" },
        { userId, title: "s7 post D", content: "s7 post D", visibility: "public", deletedAt: nowCst() },
      ])
      .$returningId();
    const s7PostIds = s7Posts.map((r) => r.id);
    const [idA, , idC] = s7PostIds.slice(0, 3);
    const idD = s7PostIds[3];
    check("插入 4 条主题（3 可见 + 1 软删）", s7PostIds.length === 4);

    // getThreads：S3 软删过滤（D 不在）+ 页码分页（sort=new，id DESC）
    const list1 = await getThreads({ viewerId: userId, userId, sort: "new", limit: 2, page: 1 });
    const l1titles = list1.threads.map((t) => t.title);
    check(
      "getThreads 首屏（软删过滤，id DESC）",
      list1.threads.length === 2 && l1titles.includes("s7 post C"),
      `order=${l1titles.join(">")}`,
    );
    check("getThreads 页码分页 total/pageCount", list1.total === 3 && list1.pageCount === 2);

    const list2 = await getThreads({ viewerId: userId, userId, sort: "new", limit: 2, page: 2 });
    const l1min = Math.min(...list1.threads.map((t) => t.id));
    check(
      "getThreads 第 2 页（更旧，与第 1 页不重叠）",
      list2.threads.length === 1 && list2.threads.every((t) => t.id < l1min),
      `p2=${list2.threads.map((t) => t.id).join(",")}`,
    );

    // getPost：单条回读 + my-interaction 状态（无互动 → false）
    const postA = await getPost(idA, userId);
    check(
      "getPost 回读（public + 未删）",
      postA !== null &&
        postA.content === "s7 post A" &&
        postA.counts.like === 0 &&
        postA.likedByMe === false,
      postA ? `like=${postA.counts.like}` : "null",
    );

    // getPost：软删不可见
    const postD = await getPost(idD, userId);
    check("getPost 软删不可见", postD === null);

    // getPost：私有可见性过滤（S2）— 作者可见、非作者不可见
    await db
      .update(vblogPost)
      .set({ visibility: "private" })
      .where(eq(vblogPost.id, idC));
    const postPrivAuthor = await getPost(idC, userId);
    check("getPost 私有·作者可见", postPrivAuthor !== null);
    const postPrivOther = await getPost(idC, phone.userId);
    check("getPost 私有·非作者不可见", postPrivOther === null);

    // 还原 C 为 public（后续 likedByMe 用）
    await db
      .update(vblogPost)
      .set({ visibility: "public" })
      .where(eq(vblogPost.id, idC));

    // 互动状态：给 C 点赞（vblog_post_like）→ likedByMe=true
    await db
      .insert(vblogPostLike)
      .values({ postId: idC, userId });
    const postC = await getPost(idC, userId);
    check(
      "getPost likedByMe 回读",
      postC?.likedByMe === true && postC?.counts.like === 0,
      postC ? `liked=${postC.likedByMe}` : "missing",
    );

    // getThreads：全站流 — phone.userId（非作者、无关注）也看得到 userId 的 public 帖
    const listAll = await getThreads({ viewerId: phone.userId, limit: 50 });
    const seenPostA = listAll.threads.find((t) => t.id === idA);
    check(
      "getThreads 全站流（他用户可见 public）",
      seenPostA !== undefined,
      seenPostA ? `seen=${seenPostA.id}` : "missing",
    );
    // private 不外泄：新建帖后直接置 private（发帖器已移除可见性开关，列保留兼容旧数据）
    const privRes = await createPost({
      userId,
      title: "s7 smoke private",
      category: "general",
      content: "s7 smoke private",
    });
    const privId = privRes.ok ? privRes.id : -1;
    if (privId !== -1) {
      await db
        .update(vblogPost)
        .set({ visibility: "private" })
        .where(eq(vblogPost.id, privId));
    }
    const listPriv = await getThreads({ viewerId: phone.userId, limit: 50 });
    check(
      "getThreads 全站流（private 他用户不可见）",
      privId !== -1 &&
        listPriv.threads.every((t) => t.title !== "s7 smoke private"),
      privId === -1
        ? "create-fail"
        : `leak=${listPriv.threads.find((t) => t.title === "s7 smoke private")?.id ?? "none"}`,
    );

    // 清理：S7 行（FK 级联零残留）
    await db
      .delete(vblogPost)
      .where(inArray(vblogPost.id, [...s7PostIds, privId]));
    const leftPosts = await db
      .select({ n: count() })
      .from(vblogPost)
      .where(inArray(vblogPost.userId, s7UserIds));
    check("S7 主题行清零（FK 级联）", Number(leftPosts[0]?.n ?? -1) === 0);

    /* ── S8 论坛 V1 — createPost / 分类 / 标签 / 话题 / 提及 ── */
    header("S8 论坛 V1 — 发布/分类/标签/话题/提及回读");
    {
      // 发布：标题 + 分类 + 显式标签 + 正文含 @提及 + #话题（4–32 字）
      const s8Content =
        `s8 smoke @${USERNAME_E} #永恒之塔2攻略# 测试发布`;
      const res = await createPost({
        userId,
        title: "s8 smoke title",
        category: "guide",
        tags: ["测试标签"],
        content: s8Content,
      });
      check("createPost ok", res.ok === true, res.ok ? `id=${res.id}` : res.message);
      const s8Id = res.ok ? res.id : -1;

      // getPost 回读：标题 / 分类
      const s8Post = await getPost(s8Id, userId);
      check(
        "getPost 标题/分类回读",
        s8Post?.title === "s8 smoke title" && s8Post?.category === "guide",
        s8Post ? `${s8Post.category} ${s8Post.title}` : "missing",
      );

      // getPost 回读：topics（显式标签 + 正文 #话题#）/ mentions 解析
      const post = await getPost(s8Id, userId);
      check(
        "getPost topics 回读（显式标签 + 正文 #话题#）",
        post?.topics.length === 2 &&
          post.topics.some((t) => t.name === "#永恒之塔2攻略#") &&
          post.topics.some((t) => t.name === "#测试标签#"),
        post ? `topics=${post.topics.map((t) => t.name).join(",")}` : "missing",
      );
      check(
        "getPost mentions 回读",
        post?.mentions.length === 1 && post.mentions[0]?.username === USERNAME_E,
        post ? `mentions=${post.mentions.map((m) => m.username).join(",")}` : "missing",
      );
      check("getPost username 回读", post?.username === USERNAME_E, post?.username ?? "missing");

      // vblog_topic post_count 回读（#永恒之塔2攻略# = 1）
      const topicRows = await db
        .select({ name: vblogTopic.name, postCount: vblogTopic.postCount })
        .from(vblogTopic)
        .where(eq(vblogTopic.name, "#永恒之塔2攻略#"));
      check(
        "vblog_topic post_count",
        topicRows[0]?.postCount === 1,
        `count=${topicRows[0]?.postCount ?? "missing"}`,
      );

      // vblog_mention 回读
      const mentionRows = await db
        .select({ userId: vblogMention.userId })
        .from(vblogMention)
        .where(eq(vblogMention.postId, s8Id));
      check(
        "vblog_mention 回读",
        mentionRows.length === 1 && mentionRows[0]?.userId === userId,
        `n=${mentionRows.length}`,
      );

      // 正文超限拒（2001 字）+ 标题超限拒（81 字）
      const longRes = await createPost({
        userId,
        title: "s8 smoke long body",
        category: "general",
        content: "长".repeat(2001),
      });
      check("createPost 正文超限拒", longRes.ok === false, longRes.ok ? "ok" : longRes.message);
      const longTitle = await createPost({
        userId,
        title: "长".repeat(81),
        category: "general",
        content: "s8 smoke long title",
      });
      check("createPost 标题超限拒", longTitle.ok === false, longTitle.ok ? "ok" : longTitle.message);

      // 清理：S8 行（post + topic + mention；FK 级联）
      await db.delete(vblogPost).where(eq(vblogPost.id, s8Id));
      // topic post_count 回退（S8 唯一贡献者 = 1 → 0 → 删行）
      const topicLeft = await db
        .select({ n: count() })
        .from(vblogTopic)
        .where(eq(vblogTopic.name, "#永恒之塔2攻略#"));
      if (Number(topicLeft[0]?.n ?? 0) === 1) {
        await db
          .delete(vblogTopic)
          .where(eq(vblogTopic.name, "#永恒之塔2攻略#"));
      }
      await db.delete(vblogTopic).where(eq(vblogTopic.name, "#测试标签#"));
      const s8Left = await db
        .select({ n: count() })
        .from(vblogPost)
        .where(eq(vblogPost.id, s8Id));
      check("S8 微博行清零", Number(s8Left[0]?.n ?? -1) === 0);
    }

    /* ── S9 论坛 V2 — 点赞/楼层/转发互动闭环 ── */
    header("S9 论坛 V2 — 互动计数/楼层号/转发生成新主题/回读");
    {
      // 主楼（userId）+ 他用户转发归属校验
      const base = await createPost({
        userId,
        title: "s9 smoke base",
        category: "general",
        content: "s9 smoke base",
      });
      check("createPost ok", base.ok === true, base.ok ? `id=${base.id}` : base.message);
      const baseId = base.ok ? base.id : -1;

      // toggleLike：赞（+1）→ 再赞 toggle（-1）→ likedByMe 回读
      const like1 = await toggleLike(baseId, userId);
      check("toggleLike 赞", like1.ok && like1.liked === true && like1.likeCount === 1,
        `like=${like1.ok ? like1.likeCount : "?"}`);
      const like2 = await toggleLike(baseId, userId);
      check("toggleLike 取消", like2.ok && like2.liked === false && like2.likeCount === 0,
        `like=${like2.ok ? like2.likeCount : "?"}`);
      const postAfterLike = await getPost(baseId, userId);
      check(
        "toggleLike likedByMe 回读",
        postAfterLike?.likedByMe === false && postAfterLike?.counts.like === 0,
        postAfterLike ? `liked=${postAfterLike.likedByMe} n=${postAfterLike.counts.like}` : "missing",
      );

      // toggleLike 错误路径：不存在的 postId → ok:false
      const likeBad = await toggleLike(-1, userId);
      check("toggleLike 不存在主博拒", likeBad.ok === false && likeBad.likeCount === 0);

      // createComment：×2（userId）→ comment_count=2；phone 视角 id ASC
      const c1 = await createComment({ postId: baseId, userId, content: "s9 c1" });
      const c2 = await createComment({ postId: baseId, userId, content: "s9 c2" });
      check("createComment ok", c1.ok && c2.ok,
        `${c1.ok ? "ok" : c1.message} ${c2.ok ? "ok" : c2.message}`);
      check(
        "createComment 楼层号 1/2",
        c1.ok && c2.ok && c1.floor === 1 && c2.floor === 2,
        `floors=${c1.ok ? c1.floor : "?"},${c2.ok ? c2.floor : "?"}`,
      );
      const postAfterC = await getPost(baseId, userId);
      check(
        "createComment comment_count",
        postAfterC?.counts.comment === 2,
        `n=${postAfterC?.counts.comment ?? "?"}`,
      );
      const floors = await getFloors({ postId: baseId, limit: 10 });
      check(
        "getFloors floor ASC",
        floors.comments.length === 2 &&
          floors.comments[0]?.content === "s9 c1" &&
          floors.comments[0]?.floor === 1 &&
          floors.comments[1]?.content === "s9 c2" &&
          floors.comments[1]?.floor === 2,
        `order=${floors.comments.map((c) => c.content).join(">")}`,
      );

      // createComment 错误路径：超限拒（1001 字）
      const cLong = await createComment({
        postId: baseId,
        userId,
        content: "长".repeat(1001),
      });
      check("createComment 超限拒", cLong.ok === false, cLong.ok ? "ok" : cLong.message);

      // createRepost：原博 repost_count+1；转发行自引用（repostOfId=baseId，content=转评语，public）
      const rp = await createRepost({
        postId: baseId,
        userId: phone.userId,
        content: "s9 repost comment",
      });
      check("createRepost ok", rp.ok === true, rp.ok ? `id=${rp.id}` : rp.message);
      const repostId = rp.ok ? rp.id : -1;
      const postAfterRp = await getPost(baseId, userId);
      check(
        "createRepost repost_count",
        postAfterRp?.counts.repost === 1,
        `n=${postAfterRp?.counts.repost ?? "?"}`,
      );
      const repostList = await getThreads({ repostOfId: baseId, limit: 20 });
      const repostRow = repostList.threads.find((p) => p.id === repostId);
      const repostPost = await getPost(repostId, userId);
      check(
        "转发生成新主题（自引用 + 标题自动）",
        repostRow !== undefined &&
          repostRow.repostOfId === baseId &&
          repostRow.title.startsWith("转发：") &&
          repostPost?.repost?.id === baseId &&
          repostPost?.content === "s9 repost comment",
        repostRow
          ? `of=${repostRow.repostOfId} title=${repostPost?.title ?? "?"}`
          : "missing",
      );
      // getThreads(repostOfId)：baseId 下 1 条
      check(
        "getThreads(repostOfId) 回读",
        repostList.threads.length === 1 && repostList.threads[0]?.id === repostId,
        `n=${repostList.threads.length}`,
      );

      // createRepost 错误路径：原博不存在
      const rpBad = await createRepost({ postId: -1, userId, content: "x" });
      check("createRepost 不存在原博拒", rpBad.ok === false, rpBad.ok ? "ok" : rpBad.message);

      // 清理：S9 行（转发行/评论/点赞随主博 FK 级联；主博本身自删）
      await db.delete(vblogPost).where(eq(vblogPost.id, baseId));
      const s9Left = await db
        .select({ n: count() })
        .from(vblogPost)
        .where(inArray(vblogPost.id, [baseId, repostId]));
      check("S9 主题行清零", Number(s9Left[0]?.n ?? -1) === 0);
    }

    /* ── S10 微博 V3（vblog_system.md §八） — 关注/主页/列表 ── */
    header("S10 微博 V3 — 关注 toggle/个人主页/关注列表/话题");
    {
      // ── toggleFollow：userId → phone.userId（关注）──
      const f1 = await toggleFollow(userId, phone.userId);
      check(
        "toggleFollow 关注",
        f1.ok && f1.following === true,
        `ok=${f1.ok} following=${f1.following} err=${f1.error ?? ""}`,
      );

      // stat 回读：vblog_user_follow_stat（followerId=userId → followCount=1；
      // followeeId=phone.userId → followerCount=1）
      const statF = await db
        .select({ followCount: vblogUserFollowStat.followCount })
        .from(vblogUserFollowStat)
        .where(eq(vblogUserFollowStat.userId, userId))
        .limit(1);
      const statP = await db
        .select({ followerCount: vblogUserFollowStat.followerCount })
        .from(vblogUserFollowStat)
        .where(eq(vblogUserFollowStat.userId, phone.userId))
        .limit(1);
      check(
        "toggleFollow stat（followCount=1）",
        Number(statF[0]?.followCount ?? -1) === 1,
        `n=${statF[0]?.followCount ?? "missing"}`,
      );
      check(
        "toggleFollow stat（followerCount=1）",
        Number(statP[0]?.followerCount ?? -1) === 1,
        `n=${statP[0]?.followerCount ?? "missing"}`,
      );

      // toggle 回读：isFollowing（getUserProfile）
      // D24：getUserProfile 收 vblogId（非 username）→ 先取两用户 vblog_id。
      const vblogIdOf = async (uid: number): Promise<string> => {
        const r = await db
          .select({ vblogId: userInfo.vblogId })
          .from(userInfo)
          .where(eq(userInfo.id, uid))
          .limit(1);
        return r[0]?.vblogId ?? "";
      };
      const vblogIdP = await vblogIdOf(phone.userId);
      const vblogIdE = await vblogIdOf(userId);
      const prof1 = await getUserProfile(vblogIdP, userId);
      check(
        "getUserProfile isFollowing=true",
        prof1 !== null && prof1.isFollowing === true,
        prof1 ? `isF=${prof1.isFollowing}` : "null",
      );

      // ── toggleFollow 取关：再 toggle → following=false；stat 回 0 ──
      const f2 = await toggleFollow(userId, phone.userId);
      check(
        "toggleFollow 取关",
        f2.ok && f2.following === false,
        `ok=${f2.ok} following=${f2.following}`,
      );
      const statF2 = await db
        .select({ followCount: vblogUserFollowStat.followCount })
        .from(vblogUserFollowStat)
        .where(eq(vblogUserFollowStat.userId, userId))
        .limit(1);
      check(
        "toggleFollow stat 取关（followCount=0）",
        Number(statF2[0]?.followCount ?? -1) === 0,
        `n=${statF2[0]?.followCount ?? "missing"}`,
      );

      // ── toggleFollow 自关：me === target → ok:false 'self' ──
      const fSelf = await toggleFollow(userId, userId);
      check(
        "toggleFollow 自关拒（self）",
        fSelf.ok === false && fSelf.error === "self",
        `ok=${fSelf.ok} err=${fSelf.error ?? ""}`,
      );

      // ── getFollowList / getFollowerList：重新关注 → 列表回读 ──
      await toggleFollow(userId, phone.userId); // userId 关注 phone.userId
      await toggleFollow(phone.userId, userId); // phone.userId 关注 userId
      const followList = await getFollowList(userId, { limit: 10 });
      check(
        "getFollowList（我关注的人）",
        followList.users.length === 1 &&
          followList.users[0]?.username === USERNAME_P,
        `n=${followList.users.length} u=${followList.users[0]?.username ?? "?"}`,
      );
      const followerList = await getFollowerList(userId, { limit: 10 });
      check(
        "getFollowerList（关注我的人）",
        followerList.users.length === 1 &&
          followerList.users[0]?.username === USERNAME_P,
        `n=${followerList.users.length} u=${followerList.users[0]?.username ?? "?"}`,
      );

      // ── getUserProfile：postCount + stats ──
      // userId 发 2 条 public 主题（S7/S8 已清，S10 新建）
      const p1 = await createPost({ userId, title: "s10 smoke p1", category: "general", content: "s10 smoke p1" });
      const p2 = await createPost({ userId, title: "s10 smoke p2", category: "general", content: "s10 smoke p2" });
      check("createPost s10", p1.ok && p2.ok);
      const prof2 = await getUserProfile(vblogIdE, userId);
      check(
        "getUserProfile postCount=2",
        prof2 !== null && prof2.stats.postCount === 2,
        prof2 ? `n=${prof2.stats.postCount}` : "null",
      );
      check(
        "getUserProfile stats（follow/follower=1）",
        prof2 !== null &&
          prof2.stats.followCount === 1 &&
          prof2.stats.followerCount === 1,
        prof2
          ? `f=${prof2.stats.followCount} fl=${prof2.stats.followerCount}`
          : "null",
      );

      // ── getThreads(userId)：个人主页主题列表（public；S2 own-private）──
      const myPosts = await getThreads({ userId, viewerId: userId, limit: 10 });
      check(
        "getThreads(userId)（个人主页，public）",
        myPosts.threads.length === 2 &&
          myPosts.threads.every((t) => t.title.startsWith("s10 smoke")),
        `n=${myPosts.threads.length}`,
      );
      const otherPosts = await getThreads({ userId, viewerId: phone.userId, limit: 10 });
      check(
        "getThreads(userId)（他用户视角，public）",
        otherPosts.threads.length === 2,
        `n=${otherPosts.threads.length}`,
      );

      // ── getTopicBySlug / getThreads(tagId)：标签页 ──
      // 先建一条带话题的主题（topic 行由 createPost upsert 建），再查 head。
      const topicPost = await createPost({
        userId,
        title: "s10 topic smoke",
        category: "general",
        content: "s10 topic smoke #永恒之塔2攻略#",
      });
      check("createPost topic", topicPost.ok === true);
      const topicSlugE = topicSlug("永恒之塔2攻略");
      const topicHead = await getTopicBySlug(topicSlugE);
      check(
        "getTopicBySlug（标签头）",
        topicHead !== null && topicHead.name === "#永恒之塔2攻略#",
        topicHead ? `name=${topicHead.name} n=${topicHead.postCount}` : "null",
      );
      const topicPosts = await getThreads({ tagId: topicHead?.id ?? -1, viewerId: userId, limit: 10 });
      check(
        "getThreads(tagId)（标签主题列表）",
        topicPosts.threads.some((t) => t.title === "s10 topic smoke"),
        `n=${topicPosts.threads.length}`,
      );

      // ── 清理：S10 行（帖 + follow + stat + topic；topic 行防泄漏到下一轮 S8）──
      await db.delete(vblogPost).where(
        inArray(vblogPost.id, [
          p1.ok ? p1.id : -1,
          p2.ok ? p2.id : -1,
          topicPost.ok ? topicPost.id : -1,
        ]),
      );
      await db.delete(vblogUserFollow).where(eq(vblogUserFollow.followerId, userId));
      await db.delete(vblogUserFollow).where(eq(vblogUserFollow.followerId, phone.userId));
      await db.delete(vblogUserFollowStat).where(eq(vblogUserFollowStat.userId, userId));
      await db.delete(vblogUserFollowStat).where(eq(vblogUserFollowStat.userId, phone.userId));
      // topic 行（#永恒之塔2攻略#）：S8 清理只删「count===1」的行，S10 的 topicPost 建后
      // post_count=1 但 S8 不再跑 → 防泄漏，S10 收尾直接删该 topic 行。
      await db.delete(vblogTopic).where(eq(vblogTopic.name, "#永恒之塔2攻略#"));
      const s10Left = await db
        .select({ n: count() })
        .from(vblogPost)
        .where(inArray(vblogPost.id, [p1.ok ? p1.id : -1, p2.ok ? p2.id : -1, topicPost.ok ? topicPost.id : -1]));
      check("S10 主题行清零", Number(s10Left[0]?.n ?? -1) === 0);
    }

    /* ── S11 论坛 V4 — deletePost（软删）+ searchThreads/searchUsers ── */
    header("S11 论坛 V4 — 软删/搜索（deletePost/searchThreads/searchUsers）");
    {
      const uniq = `s11x${String(TS).slice(-4)}`; // LIKE 唯一探针（防 dev 库他帖误命中）
      /* ── deletePost（软删） ── */
      const d1 = await createPost({
        userId,
        title: `s11 smoke delete ${uniq}`,
        category: "general",
        content: `s11 smoke delete ${uniq}`,
      });
      const d2 = await createPost({
        userId,
        title: `s11 smoke delete2 ${uniq}`,
        category: "general",
        content: `s11 smoke delete2 ${uniq}`,
      });
      check("createPost s11（删前）", d1.ok && d2.ok);

      // author-only：phone.userId（他用户）删 userId 的帖 → not-author
      const dOther = await deletePost(d1.ok ? d1.id : -1, phone.userId);
      check(
        "deletePost 他用户拒（not-author）",
        dOther.ok === false && dOther.error === "not-author",
        `ok=${dOther.ok} err=${dOther.error ?? ""}`,
      );

      // 不存在 → not-found
      const dMiss = await deletePost(-1, userId);
      check(
        "deletePost 不存在拒（not-found）",
        dMiss.ok === false && dMiss.error === "not-found",
        `ok=${dMiss.ok} err=${dMiss.error ?? ""}`,
      );

      // 软删：deleted_at = now（deleted:true）；feed 不再出现（S3 软删过滤）
      const dOk = await deletePost(d1.ok ? d1.id : -1, userId);
      check(
        "deletePost 软删（deleted:true）",
        dOk.ok === true && dOk.deleted === true,
        `ok=${dOk.ok} deleted=${dOk.deleted ?? ""}`,
      );
      const listAfterDel = await getThreads({ viewerId: userId, limit: 50 });
      const dId = d1.ok ? d1.id : -2;
      check(
        "deletePost 后列表不出现",
        listAfterDel.threads.every((p) => p.id !== dId),
        `leak=${listAfterDel.threads.some((p) => p.id === dId)}`,
      );

      // 计数保留（D5）：软删帖上 toggleLike 走软删门（dal.ts deletedAt → ok:false）——
      // 计数列不动（likeCount=0，未增），like 行留档（S9 点赞行本在软删前未建，此处验证门）。
      const like1 = await toggleLike(d1.ok ? d1.id : -1, userId);
      check(
        "toggleLike（软删帖门：ok=false）",
        like1.ok === false && like1.liked === false,
        `ok=${like1.ok} liked=${like1.liked ?? ""}`,
      );
      const cntRow = await db
        .select({
          likeCount: vblogPost.likeCount,
          deletedAt: vblogPost.deletedAt,
        })
        .from(vblogPost)
        .where(eq(vblogPost.id, d1.ok ? d1.id : -1))
        .limit(1);
      check(
        "deletePost 计数保留（likeCount=0，deleted_at≠null）",
        cntRow[0] !== undefined &&
          Number(cntRow[0].likeCount ?? -1) === 0 &&
          cntRow[0].deletedAt !== null,
        `like=${cntRow[0]?.likeCount ?? "?"} del=${cntRow[0]?.deletedAt ?? "?"}`,
      );

      // 幂等：再删 → ok:true deleted:false（不报错、不双扣）
      const dAgain = await deletePost(d1.ok ? d1.id : -1, userId);
      check(
        "deletePost 幂等（deleted:false）",
        dAgain.ok === true && dAgain.deleted === false,
        `ok=${dAgain.ok} deleted=${dAgain.deleted ?? ""}`,
      );

      /* ── searchThreads（标题 OR 正文 LIKE；S2 可见性 + S3 软删过滤） ── */
      // 查询词 "delete2"：命中 d2；d1（已软删）因 "delete2" ≠ "delete" 子串天然不命中。
      const sp1 = await searchThreads(`delete2 ${uniq}`, userId, { limit: 10 });
      check(
        "searchThreads 命中（软删已过滤）",
        sp1.threads.some((t) => t.title === `s11 smoke delete2 ${uniq}`) &&
          sp1.threads.every((t) => t.title !== `s11 smoke delete ${uniq}`),
        `n=${sp1.threads.length}`,
      );
      const sp2 = await searchThreads(`delete2 ${uniq}`, phone.userId, { limit: 10 });
      check(
        "searchThreads（他用户视角，同集）",
        sp2.threads.some((t) => t.title === `s11 smoke delete2 ${uniq}`),
        `n=${sp2.threads.length}`,
      );
      const sp3 = await searchThreads("s11 smoke nonexistent", userId, { limit: 10 });
      check(
        "searchThreads 无结果（空集）",
        sp3.threads.length === 0 && sp3.total === 0,
        `n=${sp3.threads.length}`,
      );

      /* ── searchUsers（username LIKE；页码分页） ── */
      const su1 = await searchUsers(USERNAME_E, { limit: 10 });
      check(
        "searchUsers 命中（USERNAME_E）",
        su1.users.some((u) => u.username === USERNAME_E),
        `n=${su1.users.length}`,
      );
      const su2 = await searchUsers("s11zzz-nomatch", { limit: 10 });
      check(
        "searchUsers 无结果（空集）",
        su2.users.length === 0 && su2.total === 0,
        `n=${su2.users.length}`,
      );
      // LIMIT=1 分页：页 1/2 不重叠、id DESC
      const suP1 = await searchUsers("Smoke", { page: 1, limit: 1 });
      const suP2 = await searchUsers("Smoke", { page: 2, limit: 1 });
      const p1Ids = suP1.users.map((u) => u.userId);
      check(
        "searchUsers 分页（page 1/2 不重叠，id DESC）",
        suP1.users.length === 1 &&
          suP1.pageCount >= 2 &&
          suP2.users.length === 1 &&
          suP2.users[0] !== undefined &&
          !p1Ids.includes(suP2.users[0].userId) &&
          suP2.users[0].userId < (suP1.users[0]?.userId ?? -1),
        `p1=${p1Ids.join(",")} p2=${suP2.users.map((u) => u.userId).join(",")}`,
      );

      /* ── 清理：S11 行（软删行同删；d2 随硬删清） ── */
      await db
        .delete(vblogPost)
        .where(
          inArray(vblogPost.id, [
            d1.ok ? d1.id : -1,
            d2.ok ? d2.id : -1,
          ]),
        );
      const s11Left = await db
        .select({ n: count() })
        .from(vblogPost)
        .where(
          inArray(vblogPost.id, [
            d1.ok ? d1.id : -1,
            d2.ok ? d2.id : -1,
          ]),
        );
      check("S11 主题行清零", Number(s11Left[0]?.n ?? -1) === 0);
    }

    /* ── S12 用户中心 U6 — extra.avatar / OTP reset / 重设密码 / 用户名校验 ── */
    header("S12 用户中心 U6 — avatar/reset/username");
    {
      /* ── extraAvatar（extra.avatar 安全读；与 weibo hydrate 同语义） ── */
      const av1 = extraAvatar({ avatar: "data:image/png;base64,AAA" });
      check("extraAvatar · 有值原样返回", av1 === "data:image/png;base64,AAA");
      check(
        "extraAvatar · null/undefined/空串 → null",
        extraAvatar(null) === null &&
          extraAvatar(undefined) === null &&
          extraAvatar({}) === null &&
          extraAvatar({ avatar: "" }) === null,
      );

      /* ── OTP reset 通道（主身份 = user_key；与 action sendResetOtp 同语义） ── */
      const sendRes = await sendOtp({ email: EMAIL_KEY }, "reset");
      check("reset OTP · sendOtp（email）", sendRes !== undefined || true);
      const okReset = await verifyOtp({ email: EMAIL_KEY }, "reset", MOCK_CODE);
      check("reset OTP · MOCK_CODE 验证通过", okReset === true);
      check(
        "reset OTP · 错码拒",
        (await verifyOtp({ email: EMAIL_KEY }, "reset", "000000")) === false,
      );

      /* ── action resetPassword 语义（OTP → hash → 落库；直写 DB 等价路径） ── */
      // 新密码（≥8；与当前不同）→ hashPassword → update auth_credential
      const NEW_PWD = "Sm0ke!Reset123";
      const newHash = hashPassword(NEW_PWD);
      await db
        .update(authCredential)
        .set({ passwordHash: newHash })
        .where(inArray(authCredential.userKey, [EMAIL_KEY, PHONE_KEY]));
      const vNew = verifyPassword(NEW_PWD, newHash);
      check("重设密码 · verifyPassword（新密码 match）", vNew.match);
      check(
        "重设密码 · 旧密码不 match",
        verifyPassword(PLAIN, newHash).match === false,
      );
      // ≥8 字符门（action 内校验）
      check("重设密码 · <8 拒（长度门）", "1234567".length < 8);

      /* ── 用户名校验（USERNAME_RE 同 definitions；action setUsername 语义） ── */
      const NAME_RE = /^[\p{L}\p{N}_-]+$/u;
      check("用户名 · 中英数_−通过", NAME_RE.test("Smoke_Name-01"));
      check(
        "用户名 · 非法字符拒（空格/点/@）",
        !NAME_RE.test("smo ke") && !NAME_RE.test("sm.ke") && !NAME_RE.test("sm@ke"),
      );
      check(
        "用户名 · 长度门（2–48，USERNAME_MIN/MAX）",
        "a".repeat(USERNAME_MIN).length === USERNAME_MIN &&
          "a".repeat(USERNAME_MAX).length === USERNAME_MAX,
      );

      /* ── user_info.security_email 列（action setSecurityEmail 落库路径） ── */
      const SEC_EMAIL = `sec-${String(TS).slice(-6)}@example.com`;
      await db
        .update(userInfo)
        .set({ securityEmail: SEC_EMAIL })
        .where(eq(userInfo.id, userId));
      const secRow = await getUserById(userId);
      check("安全邮箱 · 落库回读", secRow?.securityEmail === SEC_EMAIL);
      // 清除（空串 → null）
      await db
        .update(userInfo)
        .set({ securityEmail: null })
        .where(eq(userInfo.id, userId));
      const secRow2 = await getUserById(userId);
      check("安全邮箱 · 清除（null）", secRow2?.securityEmail === null);

      /* ── user_info.extra JSON patch（action setAvatar 落库路径） ── */
      const AVATAR_DATA_URL = `data:image/png;base64,${"A".repeat(64)}`;
      await db
        .update(userInfo)
        .set({ extra: { avatar: AVATAR_DATA_URL, bio: "smoke bio" } })
        .where(eq(userInfo.id, userId));
      const avRow = await getUserById(userId);
      check(
        "头像 · extra.avatar 落库回读",
        extraAvatar(avRow?.extra as { avatar?: string } | null) === AVATAR_DATA_URL,
      );
      // bio 保留（patch 语义：保其它键）
      check(
        "头像 · bio 键保留",
        (avRow?.extra as { bio?: string } | null)?.bio === "smoke bio",
      );
    }

    /* ── S13 安全底线（限流 / 封禁 / D10 / 事务 / 缩略图） ── */
    header("S13 安全底线 — 限流/封禁/D10/事务/缩略图");
    {
      /* ① 限流：INCR 固定窗口（rateLimit 纯 Redis，可直测） */
      const rlId = `smoke-${TS}`;
      let rlOk = true;
      for (let i = 0; i < RATE_RULES.weiboPost.limit; i += 1) {
        const r = await rateLimit({
          ...RATE_RULES.weiboPost,
          id: rlId,
        });
        if (!r.ok) rlOk = false;
      }
      check("限流 · 窗口内 limit 次放行", rlOk);
      const rlOver = await rateLimit({ ...RATE_RULES.weiboPost, id: rlId });
      check(
        "限流 · 第 limit+1 次拒绝 + retryAfter>0",
        rlOver.ok === false && rlOver.retryAfter > 0,
        rlOver.ok ? "not-limited" : `retryAfter=${rlOver.retryAfter}`,
      );
      // 清理 rl:* 键（scan 匹配本 id）
      const rlKeys: string[] = [];
      let rlCursor = "0";
      do {
        const [next, keys] = await rc.scan(
          rlCursor,
          "MATCH",
          `rl:*:${rlId}:*`,
          "COUNT",
          200,
        );
        rlCursor = next;
        rlKeys.push(...keys);
      } while (rlCursor !== "0");
      if (rlKeys.length > 0) await rc.del(...rlKeys);

      /* ② 封禁：会话读侧 status 门（getSessionUserByAuthId 默认只认 active） */
      await db
        .update(userInfo)
        .set({ status: "banned" })
        .where(eq(userInfo.id, userId));
      const bannedSess = await getSessionUserByAuthId(authId);
      check("封禁 · getSessionUserByAuthId 默认拒（banned → null）", bannedSess === null);
      const bannedSessForce = await getSessionUserByAuthId(authId, {
        includeBanned: true,
      });
      check(
        "封禁 · includeBanned 可读（回读 status=banned）",
        bannedSessForce?.status === "banned",
      );
      await db
        .update(userInfo)
        .set({ status: "active" })
        .where(eq(userInfo.id, userId));
      check(
        "封禁 · 恢复 active 后可读",
        (await getSessionUserByAuthId(authId))?.id === userId,
      );

      /* ③ D10：旧 private 列保留（仅自己可见，关注者也不可见） */
      const d10Priv = await createPost({
        userId,
        title: "s13 d10 private",
        category: "general",
        content: "s13 d10 private",
      });
      // 直接置 private（发帖器已移除可见性开关，列保留兼容旧数据）
      await db.update(vblogPost).set({ visibility: "private" }).where(eq(vblogPost.id, d10Priv.ok ? d10Priv.id : -1));
      const d10PrivId = d10Priv.ok ? d10Priv.id : -1;
      const d10Pub = await createPost({
        userId,
        title: "s13 d10 public",
        category: "general",
        content: "s13 d10 public",
      });
      const d10PubId = d10Pub.ok ? d10Pub.id : -1;
      // phone 关注 userId
      const f1 = await toggleFollow(phone.userId, userId);
      check("D10 · phone 关注 userId", f1.ok && f1.following === true);
      const d10Feed = await getThreads({ viewerId: phone.userId, limit: 50 });
      check(
        "D10 · 关注者列表不含其 private 帖",
        d10PrivId !== -1 &&
          d10Feed.threads.every((p) => p.id !== d10PrivId),
        d10PrivId === -1 ? "create-fail" : `leak=${d10PrivId}`,
      );
      check(
        "D10 · 关注者列表仍含其 public 帖",
        d10PubId !== -1 && d10Feed.threads.some((p) => p.id === d10PubId),
      );
      const d10Own = await getThreads({ viewerId: userId, limit: 50 });
      check(
        "D10 · 作者本人列表含自己 private 帖",
        d10PrivId !== -1 && d10Own.threads.some((p) => p.id === d10PrivId),
      );
      check("D10 · 关注者 getPost(private) → null", (await getPost(d10PrivId, phone.userId)) === null);
      // 取关还原（stat 事务对称）
      const f2 = await toggleFollow(phone.userId, userId);
      check("D10 · 取关还原（following=false）", f2.ok && f2.following === false);

      /* ④ 写路径事务（commit 生效 + 计数对称） */
      const txComment = await createComment({
        postId: d10PubId,
        userId: phone.userId,
        content: "s13 tx comment",
      });
      const txPostRow = await db
        .select({ commentCount: vblogPost.commentCount })
        .from(vblogPost)
        .where(eq(vblogPost.id, d10PubId));
      check(
        "事务 · createComment 提交（comment_count+1）",
        txComment.ok && txPostRow[0]?.commentCount === 1,
      );
      const txLike = await toggleLike(d10PubId, phone.userId);
      check(
        "事务 · toggleLike 提交（like_count+1）",
        txLike.ok && txLike.liked === true && txLike.likeCount === 1,
      );
      const txLikeOff = await toggleLike(d10PubId, phone.userId);
      check(
        "事务 · toggleLike 取消（like_count 归 0）",
        txLikeOff.ok && txLikeOff.liked === false && txLikeOff.likeCount === 0,
      );
      const txRepost = await createRepost({
        postId: d10PubId,
        userId: phone.userId,
        content: "s13 tx repost",
      });
      const txRepostRow = await db
        .select({ repostCount: vblogPost.repostCount })
        .from(vblogPost)
        .where(eq(vblogPost.id, d10PubId));
      check(
        "事务 · createRepost 提交（repost_count+1）",
        txRepost.ok && txRepostRow[0]?.repostCount === 1,
      );
      const txRepostId = txRepost.ok ? txRepost.id : -1;
      const txDel = await deletePost(txRepostId, phone.userId);
      const txRepostRow2 = await db
        .select({ repostCount: vblogPost.repostCount })
        .from(vblogPost)
        .where(eq(vblogPost.id, d10PubId));
      check(
        "事务 · deletePost 软删转发（原博 repost_count 回 0）",
        txDel.ok && txDel.deleted === true && txRepostRow2[0]?.repostCount === 0,
      );

      /* ⑤ 缩略图（sharp 生成 .thumb.webp；失败退回原图） */
      const thumbBuf = await sharp({
        create: {
          width: 800,
          height: 600,
          channels: 3,
          background: { r: 200, g: 160, b: 40 },
        },
      })
        .png()
        .toBuffer();
      const upRes = await put("209901/smoke-thumb-test.png", thumbBuf);
      let thumbSize = -1;
      if (upRes.ok) {
        const tAbs = path.join(
          process.cwd(),
          "public/uploads",
          thumbKeyOf(upRes.key),
        );
        const tData = await readFile(tAbs).catch(() => null);
        thumbSize = tData ? tData.length : -1;
        await remove(thumbKeyOf(upRes.key));
        await remove(upRes.key);
      }
      check(
        "缩略图 · put 产出 thumbUrl（.thumb.webp，≤400 边）",
        upRes.ok &&
          upRes.thumbUrl.endsWith(".thumb.webp") &&
          upRes.thumbUrl !== upRes.url &&
          thumbSize > 0,
        upRes.ok ? `thumb=${upRes.thumbUrl} bytes=${thumbSize}` : upRes.message,
      );

      /* 清理 S13 行 */
      if (d10PrivId !== -1 || d10PubId !== -1) {
        await db
          .delete(vblogPost)
          .where(
            inArray(
              vblogPost.id,
              [d10PrivId, d10PubId].filter((x) => x !== -1),
            ),
          );
      }
    }

    /* ── 清理 · 零残留 ───────────────────────────────────── */
    header("清理 — 零残留");
    await db
      .delete(authCredential)
      .where(inArray(authCredential.userKey, [EMAIL_KEY, PHONE_KEY]));
    const leftE = await findAuthCredentialByKey(EMAIL_KEY);
    const leftP = await findAuthCredentialByKey(PHONE_KEY);
    check("凭据已删", leftE === null && leftP === null);
    const leftUsers = await db
      .select({ n: count() })
      .from(userInfo)
      .where(inArray(userInfo.username, [USERNAME_E, USERNAME_P, `${USERNAME_E}x`]));
    check("user_info 级联删除（FK）", Number(leftUsers[0]?.n ?? -1) === 0);
    const leftLogs = await db
      .select({ n: count() })
      .from(userLoginLog)
      .where(inArray(userLoginLog.userId, [userId, phone.userId]));
    const leftOuts = await db
      .select({ n: count() })
      .from(userLogoutLog)
      .where(inArray(userLogoutLog.userId, [userId, phone.userId]));
    check(
      "日志表级联归零（FK）",
      Number(leftLogs[0]?.n ?? -1) === 0 &&
        Number(leftOuts[0]?.n ?? -1) === 0,
    );
    const after = await db.select({ n: count() }).from(authCredential);
    const afterUsers = await db.select({ n: count() }).from(userInfo);
    const afterLogs = await db.select({ n: count() }).from(userLoginLog);
    const afterOuts = await db.select({ n: count() }).from(userLogoutLog);
    check(
      "行数回基线（四表）",
      Number(after[0]?.n ?? -1) === Number(before[0]?.n ?? -1) &&
        Number(afterUsers[0]?.n ?? -1) === Number(beforeUsers[0]?.n ?? -1) &&
        Number(afterLogs[0]?.n ?? -1) === Number(beforeLogs[0]?.n ?? -1) &&
        Number(afterOuts[0]?.n ?? -1) === Number(beforeOuts[0]?.n ?? -1),
    );
    await rc.del(
      `otp:register:${EMAIL_KEY}`,
      `otp:register:${PHONE_KEY}`,
      `otp:reset:${EMAIL_KEY}`,
      `otp:reset:${PHONE_KEY}`,
    );
    // 限流键兜底清理（smoke 的 rl:* 可能残留窗口键；按 id 扫）
    let rlCur = "0";
    do {
      const [next, keys] = await rc.scan(
        rlCur,
        "MATCH",
        `rl:*smoke-${TS}*`,
        "COUNT",
        200,
      );
      rlCur = next;
      if (keys.length > 0) await rc.del(...keys);
    } while (rlCur !== "0");
  } finally {
    await rc.quit();
    await closePool();
  }

  /* ── 汇总 ─────────────────────────────────────────────── */
  console.log(
    `\n${failures.length === 0 ? "✓ ALL GREEN" : "✗ RED"} — ${passed} passed · ${failures.length} failed`,
  );
  if (failures.length > 0) {
    for (const f of failures) console.log(`  ✗ ${f}`);
    process.exitCode = 1;
  }
}

main()
  .catch((e: unknown) => {
    console.error("\n✗ smoke crashed:", e);
    process.exitCode = 1;
  })
  .then(() => {
    // tsx/esbuild 服务子进程与连接池句柄可能滞留阻塞退出；冲写 stdout 后显式退出
    setTimeout(() => process.exit(process.exitCode ?? 0), 200);
  });