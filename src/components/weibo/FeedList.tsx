"use client";

import { useState } from "react";
import { loadMoreAction } from "@/app/actions/weibo";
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
 * FeedList（RSC，V1；V2.5b 起为「use client」——加载更多改追加式）。
 * - posts = getFeed 产出（App Shell + Suspense 流式，R4）。
 * - 空态：第一条微博都没发时的引导文案。
 * - 「加载更多」（V2.5b）：loadMoreAction(cursor) → 追加到现有 feed 后面
 *   （不再整页导航 ?cursor=；旧行为会把前页顶掉，用户见「之前的 feed 都没了」）。
 *   cursor = 已加载末条 id；action 内 cursor+1 取严格下一页（D22 语义：
 *   getFeed 的 cursor 含末条本条，故 +1 不重复）。
 */
export function FeedList({
  posts: initialPosts,
  initialNextCursor,
  viewerId,
  viewerUsername,
}: {
  posts: FeedPost[];
  initialNextCursor: number | null;
  viewerId: number | null;
  /** V2.5：viewer 用户名（乐观评论展示；未登录/未查 → null） */
  viewerUsername?: string | null;
}) {
  const [posts, setPosts] = useState<FeedPost[]>(initialPosts);
  const [nextCursor, setNextCursor] = useState<number | null>(initialNextCursor);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onLoadMore() {
    if (nextCursor === null || loading) return;
    setLoading(true);
    setErr(null);
    const res = await loadMoreAction(nextCursor);
    console.log("[weibo] load-more:", { cursor: nextCursor, res });
    if (res.ok) {
      /* 去重：action cursor+1 严格小于末条，理论上不重复；防御性按 id 过滤 */
      const have = new Set(posts.map((p) => p.id));
      const fresh = res.posts.filter((p) => !have.has(p.id));
      setPosts((prev) => [...prev, ...fresh]);
      setNextCursor(res.nextCursor);
    } else {
      setErr(res.message);
    }
    setLoading(false);
  }

  if (initialPosts.length === 0 && posts.length === 0) {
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
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loading}
            className="inline-block rounded-full border border-line bg-surface/70 px-5 py-2 text-xs text-ink-dim transition-colors hover:border-gold/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "加载中…" : "加载更多"}
          </button>
          {err && <p className="mt-1.5 text-xs text-ember">{err}</p>}
        </div>
      )}
    </div>
  );
}