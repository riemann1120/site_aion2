/**
 * 攻略系统目录与元数据（中英双语）
 * 内容正文位于 src/data/guides/content/{zh,en}/{slug}.md（轻量攻略 Markdown）。
 * 参考站：aion2hub.com/guides（7 篇）与 aion2hub.com/leveling（10 篇）。
 */

export type GuidesLang = "zh" | "en";
export type GuideSection = "guides" | "leveling";
export type LevelingFaction = "elyos" | "asmodian";

/** 双语文本：zh 默认展示，en 为参考站原文 */
export interface LText {
  zh: string;
  en: string;
}

export interface ArticleMeta {
  slug: string;
  section: GuideSection;
  /** 升级文章所属阵营 */
  faction?: LevelingFaction;
  /** 升级卡片 / 导航徽章（如「等级 1–10」） */
  badge?: LText;
  /** 导航下拉里的短标题 */
  navLabel: LText;
  /** 第一章区间：数据已有、国服/国际服尚未开放 */
  unreleased?: boolean;
  eyebrow: LText;
  title: LText;
  /** 索引卡片摘要 + 页面 meta description */
  desc: LText;
  /** 正文页导语 */
  lead: LText;
  /** 更新日期（展示用） */
  updated: LText;
}

export const GUIDES_INDEX: {
  eyebrow: LText;
  title: LText;
  lead: LText;
} = {
  eyebrow: { zh: "指南", en: "Guides" },
  title: { zh: "永恒之塔2 指南", en: "Aion 2 Guides" },
  lead: {
    zh: "准备迎接《永恒之塔2》全球 PC 与 Steam 上线？从这里开始——海外玩家最关心的问题，随 NCSOFT 确认细节持续更新。",
    en: "Getting ready for the Aion 2 global PC & Steam launch? Start here — the answers Western players are searching for, kept up to date as NCSOFT confirms the details.",
  },
};

export const LEVELING_INDEX: {
  eyebrow: LText;
  title: LText;
  lead: LText;
  groups: { faction: LevelingFaction; title: LText; desc: LText }[];
} = {
  eyebrow: { zh: "升级", en: "Leveling" },
  title: {
    zh: "《永恒之塔2》升级指南（1–50）",
    en: "Aion 2 Leveling Guide (1–50)",
  },
  lead: {
    zh: "从 1 级逃出牢笼，到全球版 45 级上限与克拉奥洞穴，再到第一章在贝尔特伦与莫尔海姆迈向 50 级的新区间（45–50 属于第一章，全球客户端已有内容但尚未开放）——主线路径、每一处藏身处与要塞，以及哪些装备该强化到 +10。选择你的阵营。",
    en: "From your escape at level 1 to the Global level 45 cap and Krao Cave, plus the Chapter 1 band to 50 in Eltnen and Morheim (45–50 is Chapter 1, in the Global client but not yet released) — the main story path, every hideout and stronghold, and which gear to enchant to +10. Pick your faction.",
  },
  groups: [
    {
      faction: "elyos",
      title: { zh: "天族", en: "Elyos" },
      desc: {
        zh: "天族升级路线——波埃塔、贝尔特伦与坎塔斯山谷战役，直至克拉奥洞穴。",
        en: "The Elyos leveling path — Poeta, Verteron and the Cantas Valley campaign up to Krao Cave.",
      },
    },
    {
      faction: "asmodian",
      title: { zh: "魔族", en: "Asmodian" },
      desc: {
        zh: "魔族升级路线——伊斯拉根、阿尔特盖德与黑暗阵营战役，直至克拉奥洞穴。",
        en: "The Asmodian leveling path — Ishalgen, Altgard and the Dark campaign up to Krao Cave.",
      },
    },
  ],
};

export const ARTICLES: ArticleMeta[] = [
  /* ── Guides（7 篇，顺序同参考站索引） ───────────────────────── */
  {
    slug: "aion-2-release-date",
    section: "guides",
    navLabel: { zh: "发售日期", en: "Release Date" },
    eyebrow: { zh: "全球上线", en: "Global Launch" },
    title: { zh: "《永恒之塔2》发售日期", en: "Aion 2 Release Date" },
    desc: {
      zh: "2026 年 10 月 5 日——9 月 30 日开启抢先体验，以及完整的全球 PC / Steam 上线时间线。",
      en: "October 5, 2026 — Early Access from September 30, and the full global PC & Steam launch timeline.",
    },
    lead: {
      zh: "《永恒之塔2》将于 2026 年 10 月 5 日（周一）13:00 UTC 全球上线，平台为 PC（Steam 与 NC 的 PURPLE 启动器）——NCSOFT 于 2026 年 8 月 25 日在 gamescom 开幕之夜直播上以全球发售日预告片公布，Steam 的发售字段也已同步。创始人礼包抢先体验为 9 月 30 日至 10 月 4 日，同样在 13:00 UTC 开放；两个里程碑的预下载窗口也已公布：免费的上线规模测试（9 月 16 日开放，对应 9 月 17–18 日测试）与抢先体验本身（9 月 28 日，据官方 YouTube Shorts）。此次从原定的 9 月窗口后移被媒体解读为延期，NC 未作解释。游戏已在韩国与中国台湾上线（2025 年 11 月 19 日）。",
      en: "Aion 2 launches globally on Monday, October 5, 2026 at 13:00 UTC, on PC via Steam and NC's PURPLE launcher — a date NC announced with a Global Release Date Trailer at gamescom Opening Night Live on August 25, 2026, and reflected in Steam's release field. Founder's Pack Early Access runs September 30 to October 4, opening at the same hour, 13:00 UTC, and pre-download windows are now published for both milestones ahead of it: the free Launch Scale Test (September 16, for the September 17-18 test) and Early Access itself (September 28, per a YouTube Short). The move out of the previously stated September window is being reported as a delay; NC has not explained it. The game is already live in Korea and Taiwan, where it launched on November 19, 2025.",
    },
    updated: { zh: "2026 年 9 月 28 日", en: "September 28, 2026" },
  },
  {
    slug: "aion-2-launch-trailer",
    section: "guides",
    navLabel: { zh: "上线预告片", en: "Launch Trailer" },
    eyebrow: { zh: "全球上线", en: "Global Launch" },
    title: { zh: "《永恒之塔2》上线公布预告片", en: "AION 2 Launch Reveal Trailer" },
    desc: {
      zh: "Summer Game Fest 上的官方预告片——以及它公布的上线窗口（日期后来改为 2026 年 10 月 5 日）。",
      en: "The official trailer from Summer Game Fest — and the launch window it announced (the date later moved to October 5, 2026).",
    },
    lead: {
      zh: "NCSOFT 于 2026 年 6 月 5 日在 Summer Game Fest 首播了《永恒之塔2》官方上线公布预告片，宣布全球 PC 版将于 2026 年 9 月登陆 Steam 与 PURPLE 启动器。NC 随后将日期定为 2026 年 10 月 5 日，创始人礼包抢先体验自 9 月 30 日开始。",
      en: "NCSOFT premiered the official AION 2 Launch Reveal Trailer at Summer Game Fest on June 5, 2026 — and it announced the global PC launch for September 2026 on Steam and the PURPLE launcher. NC later set the date to October 5, 2026, with Founder's Pack Early Access from September 30.",
    },
    updated: { zh: "2026 年 9 月 19 日", en: "September 19, 2026" },
  },
  {
    slug: "aion-2-free-to-play",
    section: "guides",
    navLabel: { zh: "是否免费", en: "Free to Play?" },
    eyebrow: { zh: "商业化", en: "Monetization" },
    title: { zh: "《永恒之塔2》免费吗？", en: "Is Aion 2 Free to Play?" },
    desc: {
      zh: "全球版本的商业化模式——以及「付费即赢」问题。",
      en: "How the global version's monetization works — and the pay-to-win question.",
    },
    lead: {
      zh: "是的。《永恒之塔2》官方定位为免费游玩 MMORPG——全球 PC 版（Steam 与 NC PURPLE）确认免费，基础游玩无需订阅。根据 NC 2026 年 7 月 8 日的商业化方案公告，商城涵盖外观与消耗品（基纳 / Quna 为两种游戏内货币），另有按角色计费的赛季通行证、含五天抢先体验的创始人礼包，以及可选的 15 美元/月订阅（解锁市场、基纳↔Quna 兑换与订阅者专属商城档位）。韩台版本上线时因付费即赢遭到猛烈批评；NCSOFT 致歉并下架了最受争议的物品，此后为西方市场公布了更温和——但仍非完全无属性加成——的模型。",
      en: "Yes. Aion 2 is officially listed as a free-to-play MMORPG — the global PC version (Steam and NC PURPLE) is confirmed free-to-play, with no subscription required for base gameplay. As of NC's July 8, 2026 monetization-plan notice, the cash shop covers cosmetics and consumables (Kina/Quna are the two in-game currencies), alongside per-character battle passes, confirmed founder packs with a five-day head start, and an optional $15/month subscription that unlocks the market, the Kina↔Quna exchange, and a subscriber-only shop tier. The Korea/Taiwan version drew heavy pay-to-win criticism at launch; NCSOFT apologized, pulled the worst items, and has since detailed a lighter — though not power-free — model for the West.",
    },
    updated: { zh: "2026 年 9 月 19 日", en: "September 19, 2026" },
  },
  {
    slug: "aion-2-wallpapers",
    section: "guides",
    navLabel: { zh: "官方壁纸", en: "Wallpapers" },
    eyebrow: { zh: "上线准备", en: "Get Ready" },
    title: { zh: "《永恒之塔2》官方壁纸", en: "Official Aion 2 Wallpapers" },
    desc: {
      zh: "在哪里获取免费的官方《永恒之塔2》壁纸，以及在 PC 与手机上如何设置。",
      en: "Where to get the free official AION 2 wallpapers, and how to set them on PC and phone.",
    },
    lead: {
      zh: "NCSOFT 在游戏全球预告站提供免费的官方《永恒之塔2》壁纸——与全球宣传同款的虚幻引擎 5 主视觉。以下介绍下载地址，以及在 Windows、macOS、iPhone 与 Android 上的设置方法。",
      en: "NCSOFT offers free, official AION 2 wallpapers on the game's global teaser page — the same Unreal Engine 5 key art from the global campaign. Here's where to download them and how to set them on Windows, macOS, iPhone and Android.",
    },
    updated: { zh: "2026 年 6 月 6 日", en: "June 6, 2026" },
  },
  {
    slug: "aion-2-system-requirements",
    section: "guides",
    navLabel: { zh: "配置要求", en: "System Requirements" },
    eyebrow: { zh: "PC 配置", en: "PC Specs" },
    title: { zh: "《永恒之塔2》配置要求", en: "Aion 2 System Requirements" },
    desc: {
      zh: "虚幻引擎 5 版本的最低与推荐 PC 配置。",
      en: "Minimum and recommended PC specs for the Unreal Engine 5 release.",
    },
    lead: {
      zh: "《永恒之塔2》的 PC 配置要求公布在其官方 Steam 商店页（app 3393110）。最低：Windows 10/11 64 位、Ryzen 5 2600 / Core i5-10500 处理器、8 GB 内存、GTX 1050 Ti（4GB）/ RX 470（4GB）显卡、DirectX 12、100 GB 存储。推荐：Ryzen 7 3700X / Core i7-11700 处理器、16 GB 内存、RTX 2070（8GB）/ RX 5700 XT（8GB）显卡，建议使用 SSD。",
      en: "Aion 2's PC system requirements are published on its official Steam store page (app 3393110). Minimum: Windows 10/11 64-bit, a Ryzen 5 2600 / Core i5-10500 CPU, 8 GB RAM, a GTX 1050 Ti (4GB) / RX 470 (4GB) GPU, DirectX 12, and 100 GB of storage. Recommended: a Ryzen 7 3700X / Core i7-11700 CPU, 16 GB RAM, and an RTX 2070 (8GB) / RX 5700 XT (8GB) GPU, with an SSD advised.",
    },
    updated: { zh: "2026 年 9 月 8 日", en: "September 8, 2026" },
  },
  {
    slug: "aion-2-pre-registration",
    section: "guides",
    navLabel: { zh: "预约与测试", en: "Pre-Registration" },
    eyebrow: { zh: "上线准备", en: "Get Ready" },
    title: { zh: "《永恒之塔2》预约与测试", en: "Aion 2 Pre-Registration & Beta" },
    desc: {
      zh: "如何预约、在 Steam 加入愿望单，以及测试 / 抢先体验状态。",
      en: "How to pre-register, wishlist on Steam, and the beta / early-access status.",
    },
    lead: {
      zh: "截至 2026 年 8 月 31 日，《永恒之塔2》仍没有正式的全球预约门户，但 aion2.plaync.com 的官方邮件订阅提供已确认的上线奖励：订阅者可获得帕加蒂（Pagati）伙伴宠物外加一只自选宠物，上线时兑换（据 NCSOFT 6 月 5 日新闻稿）。在 Steam 加入愿望单是另一项官方上线前动作。抢先体验可以购买：Steam 与 PURPLE 上的创始人礼包（24.99 / 49.99 / 99.99 美元）含 9 月 30 日至 10 月 4 日的 5 天抢先体验，早于 2026 年 10 月 5 日的全球上线。此外现在还有免费测试——NC 于 9 月 17–18 日举办的上线规模测试，任何人在 Steam 报名即可参与。",
      en: "As of August 31, 2026 there is still no formal global pre-registration portal for Aion 2, but the official newsletter at aion2.plaync.com carries confirmed launch rewards: subscribers get the Pagati companion pet plus one selectable pet, redeemable at launch (per NCSOFT's June 5 press release). Wishlisting on Steam is the other official pre-launch action. Early access is purchasable: Founder's Packs on Steam and PURPLE ($24.99 / $49.99 / $99.99) include a 5-day head start running September 30 to October 4, ahead of the October 5, 2026 global launch. And there is now a free test — NC's Launch Scale Test on September 17-18, open to anyone via Steam sign-up.",
    },
    updated: { zh: "2026 年 8 月 31 日", en: "August 31, 2026" },
  },
  {
    slug: "aion-2-download",
    section: "guides",
    navLabel: { zh: "下载与服务器", en: "Download & Servers" },
    eyebrow: { zh: "平台", en: "Platform" },
    title: { zh: "《永恒之塔2》下载与服务器", en: "Aion 2 Download & Servers" },
    desc: {
      zh: "在哪里下载《永恒之塔2》、Steam 页面，以及北美 / 南美 / 欧洲 / 日本服务器。",
      en: "Where to download Aion 2, the Steam page, and the NA/SA/EU/Japan servers.",
    },
    lead: {
      zh: "截至 2026 年 9 月 28 日，《永恒之塔2》全球版已上线官方 Steam 商店页（app 3393110），可加入愿望单；两个预下载窗口现已生效：上线规模测试（9 月 16 日开放）与抢先体验（9 月 28 日开放，据 YouTube Shorts）。NC 已确认全球上线时间为 2026 年 10 月 5 日，平台为 PC（Steam 与 PURPLE 启动器），服务器本地部署在北美、南美、欧洲与亚洲。四个日期需要记牢：9 月 16 日与 28 日（预下载）、9 月 30 日（创始人礼包抢先体验）与 10 月 5 日（免费上线）。游戏已在韩国与中国台湾上线（2025 年 11 月 19 日起），该服务锁区。",
      en: "As of September 28, 2026 the global version of Aion 2 has an official Steam store page (app 3393110) where you can wishlist it, and two pre-download windows are now live: the Launch Scale Test (opened September 16) and Early Access (opens September 28, per a YouTube Short). NC has confirmed the global launch for October 5, 2026 on PC via Steam and the PURPLE launcher, with locally hosted servers in North America, South America, Europe, and Asia. Four dates matter: September 16 and 28 (pre-downloads), September 30 (Founder's Pack Early Access) and October 5 (free-to-play launch). The game is already live in Korea and Taiwan (since November 19, 2025), and that service is region-locked.",
    },
    updated: { zh: "2026 年 9 月 28 日", en: "September 28, 2026" },
  },

  /* ── Leveling（10 篇：天族 5 → 魔族 5，顺序同参考站） ─────────── */
  {
    slug: "elyos-levels-1-10",
    section: "leveling",
    faction: "elyos",
    badge: { zh: "等级 1–10", en: "Levels 1–10" },
    navLabel: { zh: "天族 1–10", en: "Elyos 1–10" },
    eyebrow: { zh: "天族 · 等级 1–10", en: "Elyos · Levels 1–10" },
    title: {
      zh: "《永恒之塔2》天族升级指南：1–10 级",
      en: "Aion 2 Elyos Leveling Guide: Levels 1–10",
    },
    desc: {
      zh: "逃离伊什塔城堡，觉醒为守护者，清掉贝尔特伦的首批藏身处。",
      en: "Escape Ishtar Castle, ascend to Daeva, and clear your first Verteron hideouts.",
    },
    lead: {
      zh: "逃离伊什塔城堡，加入黎明军团，5 级觉醒为守护者，清掉坎塔斯山谷的首批藏身处并完成第一次强化——天族通往克拉奥洞穴之路的开端。",
      en: "Escape Ishtar Castle, join the Dawn Legion, ascend to Daeva at level 5, clear your first Cantas Valley hideouts, and land your first enchants — the opening stretch of the Elyos road to Krao Cave.",
    },
    updated: { zh: "2026 年 9 月 19 日", en: "September 19, 2026" },
  },
  {
    slug: "elyos-levels-10-25",
    section: "leveling",
    faction: "elyos",
    badge: { zh: "等级 10–25", en: "Levels 10–25" },
    navLabel: { zh: "天族 10–25", en: "Elyos 10–25" },
    eyebrow: { zh: "天族 · 等级 10–25", en: "Elyos · Levels 10–25" },
    title: {
      zh: "《永恒之塔2》天族升级指南：10–25 级",
      en: "Aion 2 Elyos Leveling Guide: Levels 10–25",
    },
    desc: {
      zh: "坎塔斯山谷战役、德瓦尼恩面板、烙印，以及为装备输血的藏身处。",
      en: "The Cantas Valley campaign, the Daevanion board, Stigmas, and the hideouts that fuel your gear.",
    },
    lead: {
      zh: "坎塔斯山谷战役直通贝尔特伦要塞废墟——德瓦尼恩面板（12 级）与烙印（23 级）在此开放，藏身处产出的强化石开始变成真正的装备。",
      en: "The Cantas Valley campaign into the Verteron Fortress Ruins — where the Daevanion board (Lv 12) and Stigmas (Lv 23) open up and your hideout Enhance Stones start turning into real gear.",
    },
    updated: { zh: "2026 年 9 月 19 日", en: "September 19, 2026" },
  },
  {
    slug: "elyos-levels-25-40",
    section: "leveling",
    faction: "elyos",
    badge: { zh: "等级 25–40", en: "Levels 25–40" },
    navLabel: { zh: "天族 25–40", en: "Elyos 25–40" },
    eyebrow: { zh: "天族 · 等级 25–40", en: "Elyos · Levels 25–40" },
    title: {
      zh: "《永恒之塔2》天族升级指南：25–40 级",
      en: "Aion 2 Elyos Leveling Guide: Levels 25–40",
    },
    desc: {
      zh: "靠中阶藏身处与要塞推进装备评分，直指终局。",
      en: "Push gear score with mid-tier hideouts and strongholds toward the endgame.",
    },
    lead: {
      zh: "中期的峡谷与祭坛战役，穿过火之神殿——德瓦尼恩面板、烙印与一批更大的藏身处开始转化为实打实的装备评分，向克拉奥洞穴推进。",
      en: "The mid-game canyon and altar campaign through the Fire Temple — where your Daevanion board, Stigmas and a band of bigger hideouts turn into real Gear Score on the road to Krao Cave.",
    },
    updated: { zh: "2026 年 9 月 19 日", en: "September 19, 2026" },
  },
  {
    slug: "elyos-levels-40-45-krao",
    section: "leveling",
    faction: "elyos",
    badge: { zh: "等级 40–45", en: "Levels 40–45" },
    navLabel: { zh: "天族 40–45 → 克拉奥", en: "Elyos 40–45 → Krao" },
    eyebrow: { zh: "天族 · 等级 40–45 → 克拉奥洞穴", en: "Elyos · Levels 40–45 → Krao Cave" },
    title: {
      zh: "《永恒之塔2》天族升级：40–45 级与克拉奥洞穴（战力 40,000）",
      en: "Aion 2 Elyos Leveling: 40–45 & Krao Cave (Combat Power 40,000)",
    },
    desc: {
      zh: "打完战役，达到克拉奥洞穴的装备评分门槛，进入克拉奥洞穴普通。",
      en: "Finish the campaign, meet the Krao Cave Gear Score gate, and enter Krao Cave Normal.",
    },
    lead: {
      zh: "打完赤色森林战役，冲到 45 级上限，把战力推到 40,000，通关克拉奥洞穴普通——升级在此结束，终局装备阶梯由此开始。",
      en: "Finish the Scarlet Forest campaign, hit the level 45 cap, push your Combat Power to 40,000, and clear Krao Cave Normal — where leveling ends and the endgame gear ladder begins.",
    },
    updated: { zh: "2026 年 9 月 19 日", en: "September 19, 2026" },
  },
  {
    slug: "elyos-levels-45-50-eltnen",
    section: "leveling",
    faction: "elyos",
    badge: { zh: "等级 45–50", en: "Levels 45–50" },
    navLabel: { zh: "天族 45–50 · 贝尔特伦", en: "Elyos 45–50 · Eltnen" },
    unreleased: true,
    eyebrow: {
      zh: "天族 · 等级 45–50 · 贝尔特伦（第一章）· 尚未开放",
      en: "Elyos · Levels 45–50 · Eltnen (Chapter 1) · Not yet released",
    },
    title: {
      zh: "《永恒之塔2》天族升级：45–50 级（贝尔特伦）",
      en: "Aion 2 Elyos Leveling: 45–50 in Eltnen",
    },
    desc: {
      zh: "第一章区间——穿过传送门进入贝尔特伦，从 45 级冲向新的 50 级上限。",
      en: "Chapter 1 band — cross into Eltnen and push from 45 to the new level 50 cap.",
    },
    lead: {
      zh: "第一章将等级上限提高到 50 并开放贝尔特伦。穿过传送门，完成新的沙漠战役，解锁坠饰与新的阿尔卡纳槽位，在 50 级迈入终局。",
      en: "Chapter 1 raises the cap to 50 and opens Eltnen. Cross the portal, finish the new desert campaign, unlock the Pendant and new Arcana slots, and step into the endgame at level 50.",
    },
    updated: { zh: "2026 年 9 月 19 日", en: "September 19, 2026" },
  },
  {
    slug: "asmodian-levels-1-10",
    section: "leveling",
    faction: "asmodian",
    badge: { zh: "等级 1–10", en: "Levels 1–10" },
    navLabel: { zh: "魔族 1–10", en: "Asmodian 1–10" },
    eyebrow: { zh: "魔族 · 等级 1–10", en: "Asmodian · Levels 1–10" },
    title: {
      zh: "《永恒之塔2》魔族升级指南：1–10 级",
      en: "Aion 2 Asmodian Leveling Guide: Levels 1–10",
    },
    desc: {
      zh: "从伊斯拉根出发的黑暗阵营战役，直至阿尔特盖德，以及觉醒为守护者。",
      en: "The Dark campaign from Ishalgen through Altgard, and your ascension to Daeva.",
    },
    lead: {
      zh: "从伊斯拉根穿过暗影森林的黑暗阵营战役，6 级觉醒为守护者，以及你在阿尔特盖德的首批藏身处与强化——魔族通往克拉奥洞穴之路的开端。",
      en: "The Dark campaign from Ishalgen through the Shadow Forest, the Ascension to Daeva at level 6, and your first Altgard hideouts and enchants — the start of the Asmodian road to Krao Cave.",
    },
    updated: { zh: "2026 年 9 月 19 日", en: "September 19, 2026" },
  },
  {
    slug: "asmodian-levels-10-25",
    section: "leveling",
    faction: "asmodian",
    badge: { zh: "等级 10–25", en: "Levels 10–25" },
    navLabel: { zh: "魔族 10–25", en: "Asmodian 10–25" },
    eyebrow: { zh: "魔族 · 等级 10–25", en: "Asmodian · Levels 10–25" },
    title: {
      zh: "《永恒之塔2》魔族升级指南：10–25 级",
      en: "Aion 2 Asmodian Leveling Guide: Levels 10–25",
    },
    desc: {
      zh: "阿尔特盖德藏身处、装备与强化，贯穿 10–25 级。",
      en: "Altgard hideouts, gear and enchanting through the mid-teens.",
    },
    lead: {
      zh: "阿尔特盖德战役——德瓦尼恩面板（12 级）与烙印（23 级）在此开放，藏身处产出的强化石与要塞腰带卷轴开始变成真正的装备。",
      en: "The Altgard campaign — where the Daevanion board (Lv 12) and Stigmas (Lv 23) open up and your hideout Enhance Stones and stronghold belt scrolls start turning into real gear.",
    },
    updated: { zh: "2026 年 9 月 19 日", en: "September 19, 2026" },
  },
  {
    slug: "asmodian-levels-25-40",
    section: "leveling",
    faction: "asmodian",
    badge: { zh: "等级 25–40", en: "Levels 25–40" },
    navLabel: { zh: "魔族 25–40", en: "Asmodian 25–40" },
    eyebrow: { zh: "魔族 · 等级 25–40", en: "Asmodian · Levels 25–40" },
    title: {
      zh: "《永恒之塔2》魔族升级指南：25–40 级",
      en: "Aion 2 Asmodian Leveling Guide: Levels 25–40",
    },
    desc: {
      zh: "中阶藏身处与要塞，为终局累积装备评分。",
      en: "Mid-tier hideouts and strongholds, building gear score toward endgame.",
    },
    lead: {
      zh: "中期的阿尔特盖德战役——德瓦尼恩面板、烙印与一批更大的藏身处和要塞，在通往克拉奥洞穴的路上转化为实打实的装备评分。",
      en: "The mid-game Altgard campaign — where your Daevanion board, Stigmas and a band of bigger hideouts and strongholds turn into real Gear Score on the road to Krao Cave.",
    },
    updated: { zh: "2026 年 9 月 19 日", en: "September 19, 2026" },
  },
  {
    slug: "asmodian-levels-40-45-krao",
    section: "leveling",
    faction: "asmodian",
    badge: { zh: "等级 40–45", en: "Levels 40–45" },
    navLabel: { zh: "魔族 40–45 → 克拉奥", en: "Asmodian 40–45 → Krao" },
    eyebrow: {
      zh: "魔族 · 等级 40–45 → 克拉奥洞穴",
      en: "Asmodian · Levels 40–45 → Krao Cave",
    },
    title: {
      zh: "《永恒之塔2》魔族升级：40–45 级与克拉奥洞穴（战力 40,000）",
      en: "Aion 2 Asmodian Leveling: 40–45 & Krao Cave (Combat Power 40,000)",
    },
    desc: {
      zh: "打完战役，达到克拉奥洞穴的装备评分门槛，通关克拉奥洞穴普通。",
      en: "Cap the campaign, meet the Krao Cave Gear Score gate, and clear Krao Cave Normal.",
    },
    lead: {
      zh: "在吉凯尔之核打完黑暗阵营战役，冲到 45 级上限，把战力推到 40,000，通关克拉奥洞穴普通——升级在此结束，终局装备阶梯由此开始。",
      en: "Finish the Dark campaign at Zikel's Core, hit the level 45 cap, push your Combat Power to 40,000, and clear Krao Cave Normal — where leveling ends and the endgame gear ladder begins.",
    },
    updated: { zh: "2026 年 9 月 19 日", en: "September 19, 2026" },
  },
  {
    slug: "asmodian-levels-45-50-morheim",
    section: "leveling",
    faction: "asmodian",
    badge: { zh: "等级 45–50", en: "Levels 45–50" },
    navLabel: { zh: "魔族 45–50 · 莫尔海姆", en: "Asmodian 45–50 · Morheim" },
    unreleased: true,
    eyebrow: {
      zh: "魔族 · 等级 45–50 · 莫尔海姆（第一章）· 尚未开放",
      en: "Asmodian · Levels 45–50 · Morheim (Chapter 1) · Not yet released",
    },
    title: {
      zh: "《永恒之塔2》魔族升级：45–50 级（莫尔海姆）",
      en: "Aion 2 Asmodian Leveling: 45–50 in Morheim",
    },
    desc: {
      zh: "第一章区间——启程前往莫尔海姆，从 45 级冲向新的 50 级上限。",
      en: "Chapter 1 band — depart for Morheim and push from 45 to the new level 50 cap.",
    },
    lead: {
      zh: "第一章将等级上限提高到 50 并开放莫尔海姆。启程前往新区域，完成战役，解锁坠饰与新的阿尔卡纳槽位，在 50 级迈入终局。",
      en: "Chapter 1 raises the cap to 50 and opens Morheim. Depart for the new region, finish the campaign, unlock the Pendant and new Arcana slots, and step into the endgame at level 50.",
    },
    updated: { zh: "2026 年 9 月 19 日", en: "September 19, 2026" },
  },
];

export const GUIDE_ARTICLES = ARTICLES.filter((a) => a.section === "guides");
export const LEVELING_ARTICLES = ARTICLES.filter((a) => a.section === "leveling");

export function getArticle(
  section: GuideSection,
  slug: string,
): ArticleMeta | undefined {
  return ARTICLES.find((a) => a.section === section && a.slug === slug);
}

export function articlesBySection(section: GuideSection): ArticleMeta[] {
  return section === "guides" ? GUIDE_ARTICLES : LEVELING_ARTICLES;
}
