/**
 * 活动系统视图类型（DAL → 页面/客户端组件）。
 *
 * 全部为可序列化的纯对象（时间以 epoch 毫秒 + 展示串给出），
 * 服务端组件查库后可直接传给客户端组件（活动弹窗 / 新闻阅读器）。
 */

import type { ActivityPhase } from "./constants";

export interface ActivityView {
  id: number;
  slug: string;
  title: string;
  /** 眉标（"Vol.01 / Season 1"） */
  kicker: string;
  category: string;
  categoryLabel: string;
  summary: string;
  /** 活动说明正文（纯文本，段落以 \n\n 分隔） */
  description: string;
  reward: string;
  phase: ActivityPhase;
  isFeatured: boolean;
  /** 排序权重（小的在前；DAL 排序用） */
  sortOrder: number;
  startAtMs: number;
  endAtMs: number;
  /** 距结束的真实毫秒数（DAL 以请求时刻计算；≤0 = 已截止；客户端倒计时初值） */
  remainingMs: number;
  /** 展示口径（UTC+8）："12.31 10:00" */
  startLabel: string;
  endLabel: string;
  /** 仅日期（UTC+8）："12.31"（往期回顾用） */
  startDateLabel: string;
  endDateLabel: string;
  coverImage: string;
  coverAlt: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  submissionCount: number;
}

export interface NewsView {
  id: number;
  slug: string;
  title: string;
  category: string;
  categoryLabel: string;
  excerpt: string;
  /** 正文（纯文本，段落以 \n\n 分隔） */
  content: string;
  coverImage: string;
  coverAlt: string;
  source: string;
  sourceUrl: string;
  isPinned: boolean;
  publishedAtMs: number;
  /** 列表日期块："28" */
  day: string;
  /** "2026.12" */
  yearMonth: string;
  /** "2026.12.28" */
  dateLabel: string;
}

export interface NewsCategoryCount {
  key: string;
  label: string;
  count: number;
}

export interface EventsPageData {
  /** 主推大卡（进行中/即将开始里 is_featured 最靠前的一张；无则 null） */
  featured: ActivityView | null;
  /** 右侧双卡（进行中/即将开始，除主推外按 sort_order 取前 2） */
  side: ActivityView[];
  /** 往期（已结束，按结束时间倒序，最多 PAST_ACTIVITY_LIMIT 条） */
  past: ActivityView[];
  /** 已发布活动总数（刊头计数） */
  activityTotal: number;
  /** 已发布活动按展示状态的计数（活动区头部摘要 / 往期条数） */
  phaseCounts: { active: number; upcoming: number; ended: number };
  /** 已发布新闻总数（刊头计数 / 筛选 chips 分母） */
  newsTotal: number;
  /** 新闻列表（置顶在前，其余按发布时间倒序；最多 NEWS_PAGE_SIZE 条） */
  news: NewsView[];
  /** 新闻分类计数（chips 用；按 NEWS_CATEGORIES 顺序，含 0 项） */
  newsCategoryCounts: NewsCategoryCount[];
  /** 最新内容日期（刊头「更新于」）："2026.12.28"；无内容时为空串 */
  updatedLabel: string;
  /** 当前赛季（刊头展示） */
  season: { code: string; name: string };
}
