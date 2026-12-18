"use client";

/**
 * WeiboBoard（V2.5c，"use client"）：/weibo「微博」页的客户端桥。
 *
 * Composer（顶部发帖器）与 FeedList（feed）在 page.tsx 里本是两个独立 Suspense
 * 槽（各自 server 组件）——无共享父 client 边界，Composer 发帖成功无法直接 prop
 * 触达 FeedList。本桥持 FeedList 的 imperative handle（ref）：Composer onCreated
 * （action 返回的完整原创行）→ feedRef.prepend(p) → FeedList 插到 posts 顶部
 * （去重按 id）。
 *
 * 根因（V2.5b/V2.5c 一脉）：FeedList 为 "use client"，posts 在本地 state，
 * router.refresh()/updateTag 重取 RSC payload 不回填本地 state → 「发帖后 feed
 * 不更新，要刷新页面」。故走乐观插入（action 回传完整行 → FeedList prepend）。
 * posts/转发/加载更多的 state 仍由 FeedList 自管（非受控）。
 */
import { useRef } from "react";
import type { FeedPost } from "@/lib/weibo/types";
import { Composer } from "./Composer";
import { FeedList, type FeedListHandle } from "./FeedList";

export function WeiboBoard({
  initialPosts,
  initialNextCursor,
  viewerId,
  viewerUsername,
  viewerAvatar,
  showComposer,
}: {
  initialPosts: FeedPost[];
  initialNextCursor: number | null;
  viewerId: number | null;
  viewerUsername?: string | null;
  /** 头像：viewer 的 avatar（乐观评论展示；未登录/未查 → null） */
  viewerAvatar?: string | null;
  /** 登录态才渲染 Composer（未登录 → 仅 feed；登录入口在 Nav）。 */
  showComposer: boolean;
}) {
  const feedRef = useRef<FeedListHandle>(null);

  /** Composer 发帖成功 → FeedList prepend 插顶（去重按 id；免整页 refresh）。 */
  function onCreated(p: FeedPost) {
    feedRef.current?.prepend(p);
  }

  return (
    <>
      {showComposer && (
        <div className="mb-6">
          <Composer onCreated={onCreated} />
        </div>
      )}
      <FeedList
        ref={feedRef}
        initialPosts={initialPosts}
        initialNextCursor={initialNextCursor}
        viewerId={viewerId}
        viewerUsername={viewerUsername}
        viewerAvatar={viewerAvatar}
      />
    </>
  );
}