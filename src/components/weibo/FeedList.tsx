import type { FeedPost } from "@/lib/weibo/types";
import { PostCard } from "./PostCard";

/**
 * FeedSkeleton（R7：Suspense fallback = PostCard 骨架 ×3，无布局跳动）。
 * shimmer 用 globals.css .skel 规则（html.js 时生效）。
 */
export function FeedSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-line bg-surface/70 px-4 py-3.5 md:px-5 md:py-4"
        >
          <div className="flex items-center gap-2.5">
            <span className="relative h-9 w-9 overflow-hidden rounded-full bg-surface-2">
              <span className="skel" />
            </span>
            <span className="flex flex-col gap-1.5">
              <span className="relative h-3 w-24 overflow-hidden rounded bg-surface-2">
                <span className="skel" />
              </span>
              <span className="relative h-2.5 w-16 overflow-hidden rounded bg-surface-2">
                <span className="skel" />
              </span>
            </span>
          </div>
          <div className="mt-3 space-y-2">
            <span className="relative block h-3 w-full overflow-hidden rounded bg-surface-2">
              <span className="skel" />
            </span>
            <span className="relative block h-3 w-3/5 overflow-hidden rounded bg-surface-2">
              <span className="skel" />
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * FeedList（RSC，V1）：微博列表。
 * - posts = getFeed 产出（App Shell + Suspense 流式，R4）
 * - 空态：第一条微博都没发时的引导文案
 * - 游标翻页按钮：V1 简化 = 底部「加载更多」链接（?cursor=；V2 改无限滚动）
 */
export function FeedList({
  posts,
  nextCursor,
  viewerId,
  viewerUsername,
}: {
  posts: FeedPost[];
  nextCursor: number | null;
  viewerId: number | null;
  /** V2.5：viewer 用户名（乐观评论展示；未登录/未查 → null） */
  viewerUsername?: string | null;
}) {
  if (posts.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-surface/70 px-6 py-14 text-center">
        <p className="text-sm text-ink-dim">还没有微博</p>
        <p className="mt-1.5 text-xs text-ink-faint">
          发布第一条，或关注几位冒险者试试
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {posts.map((p) => (
        <PostCard
          key={p.id}
          post={p}
          viewerId={viewerId}
          viewerUsername={viewerUsername}
        />
      ))}
      {nextCursor !== null && (
        <div className="pt-1 text-center">
          <a
            href={`/weibo?cursor=${nextCursor}`}
            className="inline-block rounded-full border border-line bg-surface/70 px-5 py-2 text-xs text-ink-dim transition-colors hover:border-gold/40 hover:text-ink"
          >
            加载更多
          </a>
        </div>
      )}
    </div>
  );
}
