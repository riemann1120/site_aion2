"use client";

/**
 * FeedList（RSC，V1；V2.5b 起为「use client」——加载更多改追加式）。
 * - posts = getFeed 产出（App Shell + Suspense 流式，R4）。
 * - 空态：第一条微博都没发时的引导文案。
 * - 「加载更多」（V2.5b）：loadMoreAction(cursor) → 追加到现有 feed 后面
 *   （不再整页导航 ?cursor=；旧行为会把前页顶掉，用户见「之前的 feed 都没了」）。
 *   cursor = 已加载末条 id；action 内 cursor+1 取严格下一页（D22 语义：
 *   getFeed 的 cursor 含末条本条，故 +1 不重复）。
 * - V2.5c：posts 内部 state（非受控）+ `prepend` prop（可选）——父（WeiboBoard）
 *   在 Composer 发帖成功时 setPrepend(完整原创行) → useEffect 插到顶部（去重按 id），
 *   免整页 refresh。与转发 onReposted 同根因：FeedList posts 在本地 useState，
 *   router.refresh()/updateTag 不回填。详情页转发行不传 prepend → 纯自管。
 */
import { forwardRef, useImperativeHandle, useState, type Ref } from "react";
import {
  loadMoreAction,
  loadMoreTopicPostsAction,
  loadMoreUserPostsAction,
  type LoadMoreResult,
} from "@/app/actions/weibo";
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

export interface FeedListHandle {
  /** V2.5c：父（WeiboBoard）调——把新帖插到 feed 顶部（去重按 id）。 */
  prepend: (p: FeedPost) => void;
  /** V4：作者删除成功 → 从本地列表移除该行（免整页 refresh；UpdateTag 不回填本地 state）。 */
  remove: (postId: number) => void;
}

export const FeedList = forwardRef(function FeedList(
  {
    initialPosts,
    initialNextCursor,
    viewerId,
    viewerUsername,
    viewerAvatar,
    loadMoreUserId,
    loadMoreTopicId,
  }: {
    initialPosts: FeedPost[];
    initialNextCursor: number | null;
    viewerId: number | null;
    /** V2.5：viewer 用户名（乐观评论展示；未登录/未查 → null） */
    viewerUsername?: string | null;
    /** 头像：viewer 的 avatar（乐观评论展示；未登录/未查 → null） */
    viewerAvatar?: string | null;
    /** V3：个人主页「加载更多」target userId（→ loadMoreUserPostsAction；
     *  cursor 语义：严格小于末条 id，Q2/D22）。 */
    loadMoreUserId?: number;
    /** V3：话题页「加载更多」topicId（→ loadMoreTopicPostsAction；同 cursor 语义）。 */
    loadMoreTopicId?: number;
  },
  ref: Ref<FeedListHandle>
) {
  const [posts, setPosts] = useState<FeedPost[]>(initialPosts);
  const [nextCursor, setNextCursor] = useState<number | null>(initialNextCursor);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  /** V2.5c：imperative handle——Composer 发帖成功 → WeiboBoard 调 prepend 插顶
   *  （去重按 id；免整页 refresh）。用 ref 而非 prop+useEffect 避开
   *  react-hooks/set-state-in-effect（effect 内直接 setState）。 */
  useImperativeHandle(ref, () => ({
    prepend: (p: FeedPost) =>
      setPosts((prev) => (prev.some((x) => x.id === p.id) ? prev : [p, ...prev])),
    remove: (postId: number) =>
      setPosts((prev) => prev.filter((x) => x.id !== postId)),
  }));

  async function onLoadMore() {
    if (nextCursor === null || loading) return;
    setLoading(true);
    setErr(null);
    /* V3：按数据 prop 选 action（闭包不可序列化 → 传 id，client 内调）；
     *  优先级：topicId > userId > 默认全站 feed。 */
    const res: LoadMoreResult =
      loadMoreTopicId !== undefined
        ? await loadMoreTopicPostsAction(loadMoreTopicId, nextCursor)
        : loadMoreUserId !== undefined
          ? await loadMoreUserPostsAction(loadMoreUserId, nextCursor)
          : await loadMoreAction(nextCursor);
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

  /** V2.5c：转发成功 → 新转发行插到 feed 顶部（去重按 id；免整页 refresh）。
   *  顺带把 feed 内对应原博的 counts.repost +1（router.refresh() 对本地 state
   *  孤岛无效——FeedList posts 在 useState，refresh 重取 RSC 不回填；故乐观同步）。
   *  原博不在当前 feed（翻页外）时跳过，刷新页面自然对齐。 */
  function onReposted(p: FeedPost) {
    setPosts((prev) => {
      let next = prev;
      if (!prev.some((x) => x.id === p.id)) next = [p, ...next]; // 去重：已存在（重复转发/refresh 回填）则不插
      const origId = p.repost?.id ?? null; // 被转发对象 id = feed 里要 +1 的那条（p.repost 为原博 FeedPost）
      if (origId != null) {
        next = next.map((x) =>
          x.id === origId ? { ...x, counts: { ...x.counts, repost: x.counts.repost + 1 } } : x
        );
      }
      return next;
    });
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
    /* 第三十九轮（P0 表面类型化）：feed 不再统一 space-y-3——
       text 帖（无图纯文本）自己带 border-b 分隔线，靠分隔线分节；
       media/card 帖（有图/转发/长文）是圆角卡片，靠上下 gap 分隔。
       混排时 gap 统一用 gap-3，text 帖的 border-b 在 gap 之内、不额外撑高。 */
    <div className="flex flex-col gap-3">
      {posts.map((p) => (
        <PostCard
          key={p.id}
          post={p}
          viewerId={viewerId}
          viewerUsername={viewerUsername}
          viewerAvatar={viewerAvatar}
          onReposted={onReposted}
          /* V4（F11/D13）：删除钮随卡片渲染（仅作者自己的帖）；成功 → 本地移除 */
          onDeleted={(id) => setPosts((prev) => prev.filter((x) => x.id !== id))}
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
});