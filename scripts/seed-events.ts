/**
 * 活动系统种子数据（幂等，按 slug upsert）— 2026-12-28。
 *
 * 用法：npm run seed:events
 *   （node --env-file=.env.local --import tsx scripts/seed-events.ts）
 *
 * 约定：
 *   - 时间字面量 = UTC+8 北京墙钟（U2f）：用 Date.UTC(y, m-1, d, hh, mm) 构造「伪 UTC」Date；
 *   - 按 slug 幂等：重复执行 = 覆盖为本文定义的内容（后台改过的数据会被覆盖，仅用于初始化/演示）；
 *   - 封面图：主推活动用职业立绘占位（public/images/classes/gladiator.webp），
 *     置顶新闻用版本主视觉（public/images/keyart/home-hero.webp）。
 */

import { db, closePool } from "../src/lib/db";
import { eventActivity, eventNews } from "../src/lib/db/schema";
import type { NewDbEventActivity, NewDbEventNews } from "../src/lib/db/schema";

/** UTC+8 墙钟 → 伪 UTC Date（与 lib/db/time.ts 约定一致） */
function cst(
  y: number,
  m: number,
  d: number,
  hh = 0,
  mm = 0,
): Date {
  return new Date(Date.UTC(y, m - 1, d, hh, mm, 0, 0));
}

const activities: NewDbEventActivity[] = [
  {
    slug: "face-contest-s1",
    title: "深渊捏脸大赛",
    kicker: "Vol.01 / Season 1",
    category: "creative",
    summary:
      "用你的审美定义亚特雷亚的下一张面孔。投稿角色捏脸作品，赢取限定外观「星辉之瞳」与专属称号。",
    description:
      "【参与方式】\n在活动期间投稿你的角色捏脸截图（正面 / 侧面各一张），并附上 50 字以内的作品说明。\n\n【评选规则】\n投稿截止后进入投票阶段，由站内玩家投票选出人气前 10 名；最终获奖名单由官方评审结合投票结果确定。\n\n【奖励】\n冠军：限定外观「星辉之瞳」+ 专属称号「造物之手」；前十名：限定称号 + 深渊入场券 ×5。\n\n【说明】\n禁止使用他人作品或任何修改游戏客户端的方式参赛，违规作品将被取消资格。",
    reward: "限定外观「星辉之瞳」+ 专属称号",
    status: "published",
    isFeatured: 1,
    sortOrder: 1,
    startAt: cst(2026, 12, 15, 10, 0),
    endAt: cst(2027, 1, 9, 23, 59),
    coverImage: "/images/classes/gladiator.webp",
    coverAlt: "角色立绘（占位）",
    ctaLabel: "查看活动",
    ctaHref: "",
    secondaryLabel: "活动规则",
    secondaryHref: "",
    submissionCount: 1284,
  },
  {
    slug: "leveling-guide-race",
    title: "升级攻略赛",
    kicker: "Vol.02 / Season 1",
    category: "guide",
    summary:
      "分享 1–50 级冲级路线、装备过渡与避坑笔记，被收录的攻略将署名展示在「升级指南」专区。",
    description:
      "【征集内容】\n1–50 级冲级路线、装备过渡建议、任务取舍与避坑笔记，图文均可。\n\n【参与方式】\n在论坛「攻略心得」分类发帖，标题带上「升级攻略赛」即可视为参赛。\n\n【奖励】\n被收录进「升级指南」专区的攻略将署名展示，并获得深渊入场券 ×10 与强化材料箱 ×3。",
    reward: "深渊入场券 ×10 + 署名展示",
    status: "published",
    isFeatured: 0,
    sortOrder: 2,
    startAt: cst(2026, 12, 20, 10, 0),
    endAt: cst(2027, 1, 2, 23, 59),
    coverImage: "",
    coverAlt: "",
    ctaLabel: "查看活动",
    ctaHref: "",
    secondaryLabel: "",
    secondaryHref: "",
    submissionCount: 326,
  },
  {
    slug: "starlight-fashion-show",
    title: "星夜时装秀 · 冬日篇",
    kicker: "Vol.03 / Season 1",
    category: "fashion",
    summary:
      "以「冬日星夜」为主题搭配你的角色时装，人气投票前十将获得限定染色与站内展示位。",
    description:
      "【主题】\n以「冬日星夜」为灵感搭配你的角色时装，配色、发型与配饰不限。\n\n【参与方式】\n活动开启后投稿角色全身截图与搭配思路（100 字以内）。\n\n【奖励】\n人气前十名获得限定染色「星夜蓝」与站内展示位；参与投稿即可获得限时称号「星夜旅人」。",
    reward: "限定染色「星夜蓝」+ 站内展示位",
    status: "published",
    isFeatured: 0,
    sortOrder: 3,
    startAt: cst(2026, 12, 31, 10, 0),
    endAt: cst(2027, 1, 20, 23, 59),
    coverImage: "",
    coverAlt: "",
    ctaLabel: "查看活动",
    ctaHref: "",
    secondaryLabel: "",
    secondaryHref: "",
    submissionCount: 0,
  },
  {
    slug: "cbt-feedback",
    title: "首测反馈征集",
    kicker: "Vol.00 / Closed Beta",
    category: "community",
    summary:
      "封闭测试期间的问题反馈与建议征集，已结束。感谢 1,200 余位冒险者的反馈，共采纳 86 条建议。",
    description:
      "封闭测试期间的问题反馈与建议征集。\n\n活动已结束，共收到 1,200 余份有效反馈，采纳建议 86 条，相关修复已在后续版本中上线。",
    reward: "测试专属称号",
    status: "published",
    isFeatured: 0,
    sortOrder: 10,
    startAt: cst(2026, 11, 20, 10, 0),
    endAt: cst(2026, 12, 5, 23, 59),
    coverImage: "",
    coverAlt: "",
    ctaLabel: "",
    ctaHref: "",
    secondaryLabel: "",
    secondaryHref: "",
    submissionCount: 0,
  },
  {
    slug: "guild-recruit-season",
    title: "公会招募季",
    kicker: "Vol.00 / Pre-season",
    category: "community",
    summary: "公会预招募活动，帮助新老玩家在开服前找到固定队伍，已结束。",
    description:
      "公会预招募活动，帮助新老玩家在开服前找到固定队伍。\n\n活动已结束，共有 140 余个公会参与招募。",
    reward: "公会专属徽章",
    status: "published",
    isFeatured: 0,
    sortOrder: 11,
    startAt: cst(2026, 11, 8, 10, 0),
    endAt: cst(2026, 11, 30, 23, 59),
    coverImage: "",
    coverAlt: "",
    ctaLabel: "",
    ctaHref: "",
    secondaryLabel: "",
    secondaryHref: "",
    submissionCount: 0,
  },
  {
    slug: "abyss-first-clear-race",
    title: "深渊首杀竞速",
    kicker: "Vol.00 / Abyss",
    category: "race",
    summary: "深渊下层首领首杀竞速，记录首支通关队伍，已结束。",
    description:
      "深渊下层首领首杀竞速，记录首支通关队伍。\n\n活动已结束，首杀由「星辉」公会拿下，用时 18 分 42 秒。",
    reward: "首杀称号 + 限定坐骑",
    status: "published",
    isFeatured: 0,
    sortOrder: 12,
    startAt: cst(2026, 10, 28, 10, 0),
    endAt: cst(2026, 11, 15, 23, 59),
    coverImage: "",
    coverAlt: "",
    ctaLabel: "",
    ctaHref: "",
    secondaryLabel: "",
    secondaryHref: "",
    submissionCount: 0,
  },
];

const news: NewDbEventNews[] = [
  {
    slug: "abyss-echoes-update",
    title: "《永恒之塔 2》国服「深渊回响」版本更新公告",
    category: "announcement",
    excerpt:
      "新赛季「深渊回响」将于 1 月 3 日维护后开启：新增深渊层数、赛季通行证与职业平衡调整，完整改动清单与补偿说明见正文。",
    content:
      "各位冒险者：\n\n《永恒之塔 2》国服「深渊回响」赛季将于 1 月 3 日例行维护后正式开启，维护时间预计 06:00–09:00。\n\n【新增内容】\n- 深渊「下层」新增 3 个可探索区域，开放新的守护者首领；\n- 赛季通行证「回响之证」上线，完成赛季任务解锁专属外观与染色；\n- 职业平衡调整：格斗星、守护星、治愈星技能系数与冷却时间调整（完整数值见版本说明）。\n\n【补偿】\n维护结束后，所有于 1 月 3 日 24:00 前登录的玩家可通过邮箱领取：深渊入场券 ×3、强化材料箱 ×2、恢复药水 ×10。\n\n感谢大家的支持与等待。",
    coverImage: "/images/keyart/home-hero.webp",
    coverAlt: "「深渊回响」版本主视觉",
    source: "国服官网",
    sourceUrl: "",
    isPinned: 1,
    status: "published",
    publishedAt: cst(2026, 12, 28, 10, 0),
  },
  {
    slug: "maintenance-1226",
    title: "12 月 26 日例行维护公告",
    category: "update",
    excerpt:
      "维护时间 06:00–09:00，期间无法登录游戏。维护结束后发放补偿：深渊入场券 ×2、强化材料箱 ×1。",
    content:
      "各位冒险者：\n\n服务器将于 12 月 26 日 06:00–09:00 进行例行维护，期间无法登录游戏。\n\n【维护内容】\n- 修复部分任务在跨线后无法交付的问题；\n- 优化拍卖行检索速度；\n- 修复若干已知显示异常。\n\n维护结束后发放补偿：深渊入场券 ×2、强化材料箱 ×1。",
    coverImage: "",
    coverAlt: "",
    source: "国服官网",
    sourceUrl: "",
    isPinned: 0,
    status: "published",
    publishedAt: cst(2026, 12, 26, 9, 30),
  },
  {
    slug: "face-contest-vote-open",
    title: "捏脸大赛第一阶段投票开启",
    category: "event",
    excerpt:
      "投稿阶段已于 12 月 23 日截止，共收到 1,284 件作品。每人每日可投 3 票，投票持续至 12 月 30 日。",
    content:
      "「深渊捏脸大赛」投稿阶段已于 12 月 23 日 23:59 截止，共收到 1,284 件有效作品。\n\n【投票时间】\n12 月 24 日 12:00 – 12 月 30 日 23:59。\n\n【投票规则】\n每个账号每日可投 3 票，同一作品每日最多投 1 票；禁止任何形式的刷票行为，一经核实将清空票数并取消参赛资格。",
    coverImage: "",
    coverAlt: "",
    source: "站内活动",
    sourceUrl: "",
    isPinned: 0,
    status: "published",
    publishedAt: cst(2026, 12, 24, 12, 0),
  },
  {
    slug: "producer-letter-dec",
    title: "制作人来信：赛季玩法与职业平衡调整方向",
    category: "announcement",
    excerpt:
      "我们整理了首月玩家反馈中最集中的三个问题，并说明后续调整计划与时间表。",
    content:
      "各位冒险者：\n\n首月测试开启以来，我们收到了大量关于赛季玩法与职业平衡的反馈。本期制作人来信集中回应三个问题：\n\n一、赛季时长与奖励节奏：赛季将持续 10 周，通行证奖励节奏会在 1 月版本中前移；\n二、职业平衡：格斗星与守护星在 PvP 中的强度偏高，将在 1 月 3 日版本中进行首轮调整；\n三、组队体验：正在评估跨服匹配与副本匹配等待时间的优化方案。\n\n感谢每一位留下反馈的冒险者。",
    coverImage: "",
    coverAlt: "",
    source: "国服官网",
    sourceUrl: "",
    isPinned: 0,
    status: "published",
    publishedAt: cst(2026, 12, 22, 18, 0),
  },
  {
    slug: "winter-login-gift",
    title: "冬季登录福利「星光礼赞」发放说明",
    category: "community",
    excerpt:
      "12 月 20 日至 1 月 5 日累计登录 7 天，可领取限定坐骑「星辉麋鹿」与强化材料箱。",
    content:
      "12 月 20 日至 1 月 5 日，累计登录 7 天即可领取冬季限定奖励：\n\n- 第 1 天：恢复药水 ×10\n- 第 3 天：强化材料箱 ×2\n- 第 5 天：深渊入场券 ×2\n- 第 7 天：限定坐骑「星辉麋鹿」\n\n奖励通过游戏内邮箱发放，请在活动结束前领取。",
    coverImage: "",
    coverAlt: "",
    source: "官方微博",
    sourceUrl: "",
    isPinned: 0,
    status: "published",
    publishedAt: cst(2026, 12, 20, 10, 0),
  },
  {
    slug: "server-expansion",
    title: "服务器扩容与分线调整公告",
    category: "update",
    excerpt:
      "为缓解晚间高峰排队，本周新增两组服务器分线，并优化跨服匹配的等待时间。",
    content:
      "为缓解晚间高峰时段的排队情况，本周维护后新增两组服务器分线，并对跨服匹配的等待时间进行了优化。\n\n如遇登录异常，请尝试重新选择分线或稍后再试。",
    coverImage: "",
    coverAlt: "",
    source: "国服官网",
    sourceUrl: "",
    isPinned: 0,
    status: "published",
    publishedAt: cst(2026, 12, 18, 16, 0),
  },
];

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
