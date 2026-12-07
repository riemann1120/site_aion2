import type { ItemEntry } from "@/data/schema";

/**
 * [真]创龙王巨剑 #110120035
 * 采集 2026-12-06 · 多源交叉验证：
 *  - aion2.dvg.cn 台服词条（简体名/神话/图标 0130）
 *  - 6sword（NC 官方数据镜像：全部属性/魂印池）
 *  - questlog.gg / aion2hub（英文名 [True] Genesis Dragon Lord Greatsword、格挡减免属性）
 */
export const item: ItemEntry = {
  id: "110120035",
  slug: "true-creation-dragon-king-greatsword",
  name: "[真]创龙王巨剑",
  nameEn: "[True] Genesis Dragon Lord Greatsword",
  rarity: "神话",
  category: "巨剑",
  classes: ["剑星"],
  itemLevel: 148,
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
    { label: "攻击力", value: "693 – 937" },
    { label: "命中", value: "200" },
    { label: "暴击", value: "300" },
    { label: "PVE 伤害增幅", value: "7.5%" },
    { label: "格挡", value: "300" },
    { label: "格挡伤害减免", value: "100,000" },
    { label: "格挡伤害减免率", value: "37%" },
  ],
  soulInscriptionPool: [
    { label: "威力", range: "99 – 121" },
    { label: "精确", range: "99 – 121" },
    { label: "攻击力", range: "39 – 52" },
    { label: "命中", range: "83 – 102" },
    { label: "暴击", range: "46 – 60" },
    { label: "生命力", range: "374 – 437" },
    { label: "精神力", range: "187 – 222" },
    { label: "战斗速度", range: "16.8% – 19.4%" },
    { label: "异常状态击中", range: "28.1% – 32.3%" },
    { label: "多段打击击中", range: "11.9% – 13.8%" },
    { label: "暴击攻击力", range: "63 – 79" },
    { label: "后方攻击力", range: "63 – 79" },
    { label: "前方攻击力", range: "63 – 79" },
    { label: "格挡", range: "70 – 88" },
    { label: "伤害增幅", range: "7.6% – 8.8%" },
    { label: "武器伤害增幅", range: "18.2% – 21%" },
  ],
  acquisition: {
    text: "龙裔传承锻造线（金属武器制作）——官方未直接公布获取数据",
    confidence: "medium",
  },
  related: [
    {
      name: "创龙王巨剑",
      id: "110120017",
      note: "基础版 · 攻击 548 – 742",
    },
    { name: "[真]闪耀的创龙王巨剑", note: "闪耀版 · 顶级（148–154）" },
  ],
  icon: "/images/items/gs_0130.png",
  sources: [
    {
      name: "AION2 攻略站 · DVG 游戏网（台服词条）",
      url: "https://aion2.dvg.cn/zh/item_info.php?id=110120035",
      note: "简体名 / 稀有度 / 图标",
    },
    {
      name: "6sword（NC 官方数据镜像）",
      url: "https://6sword.com/zh-TW/aion2/items/110120035",
      note: "全部基础属性 / 魂印池",
    },
    {
      name: "Questlog.gg AION 2 数据库",
      url: "https://questlog.gg/aion-2/en-nc/db/items",
      note: "英文名 / 格挡减免属性",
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
