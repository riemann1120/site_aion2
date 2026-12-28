/**
 * 活动系统常量单源 —— 页面 / DAL / 未来后台共用；改这里即全站生效。
 *
 * 分类与状态在 DB 里是 varchar(24) / varchar(16) 存 key（不建枚举表）；
 * 中文标签只在这里维护，DAL 返回带 label 的视图对象。
 */

/** 活动分类（固定枚举；新增分类 = 加一项 + 存量数据不改） */
export const ACTIVITY_CATEGORIES = [
  { key: "creative", label: "创意赛事" },
  { key: "guide", label: "攻略征集" },
  { key: "fashion", label: "外观搭配" },
  { key: "race", label: "竞速挑战" },
  { key: "community", label: "社区征集" },
] as const;

export type ActivityCategoryKey = (typeof ACTIVITY_CATEGORIES)[number]["key"];

/** 新闻分类（固定枚举） */
export const NEWS_CATEGORIES = [
  { key: "announcement", label: "官方公告" },
  { key: "update", label: "版本更新" },
  { key: "event", label: "赛事活动" },
  { key: "community", label: "社区动态" },
] as const;

export type NewsCategoryKey = (typeof NEWS_CATEGORIES)[number]["key"];

/** 内容生命周期（DB status 列；与展示状态无关）
 *  draft 草稿 / pending 待审核 / rejected 已驳回 / published 已上线 / archived 已下线
 *  （审核流见 admin_system.md §5.1；公开页只读 published） */
export const CONTENT_STATUSES = [
  "draft",
  "pending",
  "rejected",
  "published",
  "archived",
] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

/**
 * 活动展示状态（DAL 由 start_at / end_at 相对当前时间派生，不落库）：
 *   upcoming = now < start_at        即将开始（azure）
 *   active   = start_at ≤ now ≤ end_at  进行中（jade）
 *   ended    = now > end_at          已结束（ink-faint）
 */
export const ACTIVITY_PHASES = ["upcoming", "active", "ended"] as const;
export type ActivityPhase = (typeof ACTIVITY_PHASES)[number];

const ACTIVITY_CATEGORY_LABELS = new Map<string, string>(
  ACTIVITY_CATEGORIES.map((c) => [c.key, c.label]),
);
const NEWS_CATEGORY_LABELS = new Map<string, string>(
  NEWS_CATEGORIES.map((c) => [c.key, c.label]),
);

/** 分类 key → 中文标签（未知 key 原样返回，避免后台脏数据直接炸页面） */
export function activityCategoryLabel(key: string): string {
  return ACTIVITY_CATEGORY_LABELS.get(key) ?? key;
}

export function newsCategoryLabel(key: string): string {
  return NEWS_CATEGORY_LABELS.get(key) ?? key;
}

/** 活动页最多展示的往期条数（其余留给未来「全部往期」列表页） */
export const PAST_ACTIVITY_LIMIT = 3;

/** 新闻区默认展示条数（含置顶；其余留给未来「全部新闻」列表页） */
export const NEWS_PAGE_SIZE = 6;

/**
 * 当前赛季（刊头展示用；后台化之前先作为常量维护）。
 * 换季时改这里即可。
 */
export const CURRENT_SEASON = { code: "S1", name: "深渊回响" } as const;
