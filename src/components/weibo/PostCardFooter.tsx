"use client";

import { useState } from "react";
import type { FeedComment, FeedPost } from "@/lib/weibo/types";
import { ActionBar } from "./ActionBar";
import { CommentPreview } from "./CommentPreview";

/**
 * PostCardFooter（"use client"，V2.5）：底栏互动 + 评论预览的客户端桥。
 *
 * - ActionBar（V2：点赞/评论/转发）与 CommentPreview（V2.5：最新 ≤3 条评论预览）
 *   共享一个「本地评论列表」state——评论提交成功时把新评论插到列表头
 *   （id 取负占位，refresh 后由服务端数据覆盖），feed 卡片即时见新评论。
 * - PostCard（RSC）传 initialComments（服务端 hydrate）；router.refresh() 后
 *   React 用新 props 重渲染，本地列表随之重置（useEffect 同步 props → state）。
 */
export function PostCardFooter({
  post,
  viewerId,
  viewerUsername,
  viewerAvatar,
  onReposted,
  surface = "card",
}: {
  post: FeedPost;
  viewerId: number | null;
  /** V2.5：viewer 用户名（乐观评论展示；未登录/未查 → null） */
  viewerUsername?: string | null;
  /** 头像：viewer 的 avatar（乐观评论展示；未登录/未查 → null） */
  viewerAvatar?: string | null;
  /** V2.5c：转发成功 → FeedList 插到 feed 顶部（上抛自 ActionBar）。 */
  onReposted?: (p: FeedPost) => void;
  /** 第三十九轮（P0）：表面形态透传给 ActionBar（text 帖的 rail 画上边线）。 */
  surface?: "text" | "card";
}) {
  const initial = post.latestComments ?? [];
  const [localComments, setLocalComments] = useState<FeedComment[]>(initial);

  /* router.refresh() 后服务端 latestComments 更新 → 用权威数据覆盖本地列表
     （丢弃乐观条目）。render 期间同步（prev !== latest 时 set，React 官方
     "you-might-not-need-an-effect" 模式）——避免 effect 内 setState 级联渲染。 */
  const latest = post.latestComments;
  const [prevLatest, setPrevLatest] = useState(latest);
  if (latest !== undefined && latest !== prevLatest) {
    setPrevLatest(latest);
    setLocalComments(latest);
  }

  return (
    <>
      <ActionBar
        post={post}
        viewerId={viewerId}
        onCommented={(c) => {
          setLocalComments((list) => [c, ...list]);
        }}
        onReposted={onReposted}
        viewerUsername={viewerUsername}
        viewerAvatar={viewerAvatar}
        surface={surface}
      />
      <CommentPreview
        postId={post.id}
        comments={localComments}
        total={post.counts.comment}
      />
    </>
  );
}