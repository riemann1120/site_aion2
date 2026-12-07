// 站点展示数据（演示用 mock，后续接入真实数据源）
// 数据口径参考台服 aion2.dvg.cn/zh 与韩服 aion2.app/ko/db

export const dataVersion = {
  source: "游戏客户端",
  version: "国服资料 v1.0",
  updatedAt: "2026-12-05",
};

/* 数据库统计（韩服式图标+数字行） */
export const dbStats = [
  { key: "items", icon: "sword", label: "物品装备", count: 13154 },
  { key: "skills", icon: "spark", label: "职业技能", count: 16815 },
  { key: "quests", icon: "scroll", label: "任务指南", count: 1583 },
  { key: "npcs", icon: "user", label: "角色 · NPC", count: 13947 },
  { key: "dungeons", icon: "fortress", label: "副本首领", count: 109 },
  { key: "maps", icon: "map", label: "地图 · 区域", count: 326 },
] as const;

/* 资料库分类（台服分类树压平为卡片）
 * img：分类代表图——自资料站物品库挑选的代表词条图标，已存 public/images/db/
 *   weapon 炽焰龙王巨剑 / armor 守卫者军团长护手 / accessory 应龙王戒指
 *   arcana 活力镜子 / pantheon 雕像：奇柏利斯克 / consumable 上级生命秘药
 *   material 突破石碎片 / currency 基纳（256–512px PNG）
 */
export const dbCategories = [
  { key: "weapons", icon: "sword", name: "武器", sub: "长剑 · 短剑 · 战锤 · 巨剑 …", kinds: 10, img: "/images/db/cat-weapon.png" },
  { key: "armor", icon: "shield", name: "护甲", sub: "头盔 · 肩甲 · 上衣 · 下装 …", kinds: 8, img: "/images/db/cat-armor.png" },
  { key: "accessories", icon: "ring", name: "配饰", sub: "戒指 · 耳环 · 项链 · 手镯 …", kinds: 6, img: "/images/db/cat-accessory.png" },
  { key: "arcana", icon: "gem", name: "阿尔卡纳", sub: "铃铛 · 镜子 · 罗盘 · 沙漏 …", kinds: 10, img: "/images/db/cat-arcana.png" },
  { key: "pantheon", icon: "crown", name: "万神殿", sub: "画作 · 雕像 · 巨像", kinds: 3, img: "/images/db/cat-pantheon.png" },
  { key: "consumables", icon: "flask", name: "消耗品", sub: "外观商品 · 称号 · 坐骑灵魂", kinds: 3, img: "/images/db/cat-consumable.png" },
  { key: "materials", icon: "box", name: "材料 · 杂项", sub: "制作 · 采集 · 突破 · 转换 …", kinds: 14, img: "/images/db/cat-material.png" },
  { key: "currency", icon: "coin", name: "货币 · 票券", sub: "通用货币 · 扫荡券 · 票券", kinds: 2, img: "/images/db/cat-currency.png" },
] as const;

/* 职业（AION 2 共 9 职业）；img=台服立绘（已下载至 public/images/classes/）；emblem=仅有纹章图的职业 */
export type Role = "输出" | "坦克" | "治疗" | "辅助";
export const classes: {
  name: string;
  img: string;
  role: Role;
  desc: string;
  unreleased?: boolean;
  emblem?: boolean;
}[] = [
  { name: "剑星", img: "gladiator", role: "输出", desc: "近战输出" },
  { name: "守护星", img: "templar", role: "坦克", desc: "防御与保护" },
  { name: "杀星", img: "assassin", role: "输出", desc: "爆发与机动" },
  { name: "弓星", img: "ranger", role: "输出", desc: "远程物理" },
  { name: "魔道星", img: "sorcerer", role: "输出", desc: "元素法术" },
  { name: "精灵星", img: "elementalist", role: "输出", desc: "召唤与控制" },
  { name: "治愈星", img: "cleric", role: "治疗", desc: "恢复与支援" },
  { name: "护法星", img: "chanter", role: "辅助", desc: "增益与近战" },
  { name: "拳星", img: "fighter", role: "输出", desc: "连击与压制", unreleased: true, emblem: true },
];

/* 装备速览；icon=台服顶级武器图标（已下载至 public/images/items/） */
export type Rarity = "传说" | "神话" | "史诗" | "稀有";
export const gearShowcase: {
  name: string;
  icon: string;
  /** 物品主键；同 ID 词条已收录时，卡片自动生成详情页链接 */
  itemId?: string;
  rarity: Rarity;
  slot: string;
  level: number;
  stats: [string, string][];
  source: string;
}[] = [
  {
    name: "[真]创龙王巨剑",
    icon: "gs_0130",
    itemId: "110120035",
    rarity: "神话",
    slot: "巨剑",
    level: 148,
    stats: [
      ["攻击力", "693 – 937"],
      ["暴击", "300"],
    ],
    source: "传承锻造 · 详见词条",
  },
  {
    name: "[真]闪耀的灭龙王法杖",
    icon: "st",
    rarity: "传说",
    slot: "法杖",
    level: 150,
    stats: [
      ["魔力", "1,211"],
      ["法术强度", "+14.2%"],
    ],
    source: "龙之裂隙 · 首领掉落",
  },
  {
    name: "解放 · 白夜冰霜巨剑",
    icon: "gs_moon",
    rarity: "史诗",
    slot: "巨剑",
    level: 145,
    stats: [
      ["攻击力", "1,102"],
      ["冰霜伤害", "+8.6%"],
    ],
    source: "解放副本 · 首领掉落",
  },
  {
    name: "[真]创龙王拳甲",
    icon: "gt",
    rarity: "史诗",
    slot: "拳甲",
    level: 145,
    stats: [
      ["攻击力", "986"],
      ["连击等级", "+12"],
    ],
    source: "龙之裂隙 · 首领掉落",
  },
  {
    name: "[真]闪耀的创龙王弓",
    icon: "bw",
    rarity: "传说",
    slot: "弓",
    level: 150,
    stats: [
      ["攻击力", "1,198"],
      ["攻击速度", "+9.3%"],
    ],
    source: "龙之裂隙 · 首领掉落",
  },
  {
    name: "执政官亲卫队长臂甲",
    icon: "guarder",
    rarity: "稀有",
    slot: "臂甲",
    level: 140,
    stats: [
      ["防御力", "654"],
      ["韧性", "+6.1%"],
    ],
    source: "军团要塞 · 军团奖励",
  },
];

/* 工具（aion2hub "The Arsenal" 口径） */
export const tools: {
  name: string;
  badge: "LIVE" | "HOT" | "NEW";
  desc: string;
  icon: string;
}[] = [
  {
    name: "构筑规划器",
    badge: "HOT",
    icon: "layers",
    desc: "规划完整角色——装备、阿尔卡纳、宠物、技能、守护神——查看属性总和，保存并分享。",
  },
  {
    name: "裂隙计时器",
    badge: "LIVE",
    icon: "clock",
    desc: "时空裂隙开启实时倒计时，自动转换为你的时区，不再错过任何一次开启。",
  },
  {
    name: "强化模拟器",
    badge: "LIVE",
    icon: "wrench",
    desc: "模拟强化——到达 +X 需要多少强化石与金币，含保底机制模型。",
  },
  {
    name: "资料数据库",
    badge: "LIVE",
    icon: "sword",
    desc: "AION 2 全部物品、技能、套装与属性——可检索、可筛选、实时同步。",
  },
  {
    name: "交互地图",
    badge: "LIVE",
    icon: "map",
    desc: "亚特雷亚、副本与隐藏立方体位置——完整绘制、可检索。",
  },
  {
    name: "制造计算器",
    badge: "NEW",
    icon: "wrench",
    desc: "任选配方，生成整条制造链的基础材料购物清单。",
  },
];

/* 公告（封测期内容口径：一手信息 / BUG 汇总 / 测试周报） */
export const news: {
  badge: string;
  badgeTone: "gold" | "azure" | "ember";
  title: string;
  meta: string;
}[] = [
  {
    badge: "封测情报",
    badgeTone: "gold",
    title: "国服首次封闭测试报名通道开启——名额与职业分布说明",
    meta: "2026-12-05 · 编辑",
  },
  {
    badge: "数据更新",
    badgeTone: "azure",
    title: "国服资料库 v1.0 上线：首批 12,000+ 词条完成入库与校对",
    meta: "2026-12-05 · 数据组",
  },
  {
    badge: "社区活动",
    badgeTone: "ember",
    title: "测试周报 #1 开始征集：提交你的 BUG、反馈与战报",
    meta: "2026-12-04 · 运营",
  },
];

/* 国服节点排期（计划书口径 + 示例时间） */
export const timeline = {
  months: ["2026.12", "2027.01", "2027.02", "2027.03", "2027.04", "2027.05", "2027.06"],
  events: [
    { name: "封闭测试", start: 1, span: 1, tone: "ember" as const, live: true },
    { name: "资料库 · 词条入库", start: 1, span: 2, tone: "azure" as const },
    { name: "预约开启", start: 4, span: 2, tone: "gold" as const },
    { name: "公测上线", start: 6, span: 2, tone: "gold" as const },
    { name: "赛季 S1", start: 7, span: 1, tone: "gold-soft" as const, more: true },
  ],
};
