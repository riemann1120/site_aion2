import type { ItemEntry } from "@/data/schema";

/**
 * 创龙王巨剑 #110120017
 * 采集 2026-12-06 · 多源交叉验证：
 *  - aion2.dvg.cn 台服词条（ID/稀有度/同级对比）
 *  - 6sword（NC 官方数据镜像：全部基础属性/魂印池）
 *  - aion2guide.wiki（英文名/可制作标记）
 */
export const item: ItemEntry = {
  id: "110120017",
  slug: "chuanglongwang-greatsword",
  name: "创龙王巨剑",
  nameEn: "Genesis Dragon Lord Greatsword",
  rarity: "神话",
  category: "巨剑",
  classes: ["剑星"],
  itemLevel: 128,
  equipLevel: 45,
  race: "天族",
  tradeable: true,
  storage: true,
  disassemble: true,
  manastoneSlots: 5,
  theostoneSlots: 1,
  soulInscriptionOptions: 6,
  appearance: "龙之红色吐息（巨剑）",
  stats: [
    { label: "攻击力", value: "548 – 742" },
    { label: "命中", value: "100" },
    { label: "暴击", value: "150" },
    { label: "PVE 伤害增幅", value: "5%" },
    { label: "格挡", value: "150" },
  ],
  soulInscriptionPool: [
    { label: "威力", range: "90 – 111" },
    { label: "精确", range: "90 – 111" },
    { label: "攻击力", range: "36 – 48" },
    { label: "命中", range: "76 – 94" },
    { label: "暴击", range: "42 – 55" },
    { label: "生命力", range: "340 – 398" },
    { label: "精神力", range: "170 – 203" },
    { label: "战斗速度", range: "15.3% – 17.7%" },
    { label: "异常状态击中", range: "25.5% – 29.4%" },
    { label: "多段打击击中", range: "10.8% – 12.5%" },
    { label: "暴击攻击力", range: "58 – 74" },
    { label: "后方攻击力", range: "58 – 74" },
    { label: "前方攻击力", range: "58 – 74" },
    { label: "格挡", range: "64 – 81" },
    { label: "伤害增幅", range: "6.9% – 8%" },
    { label: "武器伤害增幅", range: "16.6% – 19.1%" },
  ],
  acquisition: {
    text: "龙裔传承锻造线（金属武器制作）——官方未直接公布获取数据，以攻略站「可制作」标记为准",
    confidence: "medium",
  },
  related: [
    { name: "灭龙王巨剑", id: "110120018", note: "魔族对应 · 神话" },
    { name: "闪耀的创龙王巨剑", note: "闪耀变体（Splendent）" },
    {
      name: "[真]创龙王巨剑",
      id: "110120035",
      note: "顶端版本 · 攻击 693 – 937",
    },
  ],
  icon: "/images/items/gs_0117.png",
  sources: [
    {
      name: "AION2 攻略站 · DVG 游戏网（台服词条）",
      url: "https://aion2.dvg.cn/zh/item_info.php?id=110120017",
      note: "稀有度 / ID / 同级对比",
    },
    {
      name: "6sword（NC 官方数据镜像）",
      url: "https://6sword.com/zh-TW/aion2/items/110120017",
      note: "全部基础属性 / 魂印池",
    },
    {
      name: "Aion2 Guide Wiki",
      url: "https://aion2guide.wiki/items",
      note: "英文名 / 可制作标记",
    },
  ],
  changelog: [
    {
      date: "2026-12-06",
      text: "首次收录：多源官方数据汇总（agent 自动采集 + 交叉验证）",
      by: "内容 Agent",
    },
  ],
  createdAt: "2026-12-06",
  updatedAt: "2026-12-06",
};
