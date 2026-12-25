"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  createRepostAction,
  toggleLikeAction,
} from "@/app/actions/weibo";
import type { FeedPost } from "@/lib/weibo/types";
import { REPOST_MAX_CHARS } from "@/lib/weibo/constants";

/**
 * ThreadActions（"use client"）：主楼底栏互动 —— 点赞 / 回复（跳楼层区）/ 转发（生成新主题）。
 * 未登录时三钮不可用（登录入口在 Nav）。
 */
export function ThreadActions({
  post,
  viewerId,
}: {
  post: FeedPost;
  viewerId: number | null;
}) {
  const router = useRouter();
  const [liked, setLiked] = useState(post.likedByMe);
  const [likeCount, setLikeCount] = useState(post.counts.like);
  const [likeBusy, setLikeBusy] = useState(false);

  const [repostOpen, setRepostOpen] = useState(false);
  const [repostText, setRepostText] = useState("");
  const [repostBusy, setRepostBusy] = useState(false);
  const [repostErr, setRepostErr] = useState<string | null>(null);

  async function onLike() {
    if (viewerId === null || likeBusy) return;
    setLikeBusy(true);
    const nextLiked = !liked;
    const nextCount = Math.max(likeCount + (nextLiked ? 1 : -1), 0);
    setLiked(nextLiked);
    setLikeCount(nextCount);

    const res = await toggleLikeAction(post.id);
    if (!res.ok) {
      setLiked(!nextLiked);
      setLikeCount(likeCount);
    } else {
      setLiked(res.liked);
      setLikeCount(res.likeCount);
    }
    setLikeBusy(false);
  }

  async function onRepost() {
    const text = repostText.trim();
    if (!text || repostBusy || viewerId === null) return;
    setRepostBusy(true);
    setRepostErr(null);
    const fd = new FormData();
    fd.set("postId", String(post.id));
    fd.set("content", text);

    const res = await createRepostAction(fd);
    if (res.ok) {
      router.push(`/forum/${res.id}`);
      router.refresh();
      return;
    }
    setRepostErr(res.message);
    setRepostBusy(false);
  }

  const btn =
    "inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-xs text-ink-dim transition-colors hover:border-gold/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="mt-4 border-t border-line/60 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onLike}
          disabled={viewerId === null || likeBusy}
          title={viewerId === null ? "登录后点赞" : liked ? "取消点赞" : "点赞"}
          aria-pressed={liked}
          className={`${btn} ${liked ? "border-gold/50 bg-gold/10 text-gold-soft" : ""}`}
        >
          <IconLike filled={liked} />
          <span>赞</span>
          <span className="font-mono tabular-nums">{likeCount}</span>
        </button>

        <a href="#replies" className={btn} title="跳到回复区">
          <IconComment />
          <span>回复</span>
          <span className="font-mono tabular-nums">{post.counts.comment}</span>
        </a>

        <button
          type="button"
          onClick={() => viewerId !== null && setRepostOpen((v) => !v)}
          disabled={viewerId === null}
          title={viewerId === null ? "登录后转发" : "转发"}
          aria-expanded={repostOpen}
          className={btn}
        >
          <IconRepost />
          <span>转发</span>
          <span className="font-mono tabular-nums">{post.counts.repost}</span>
        </button>

        {post.visibility === "private" && (
          <span className="ml-auto text-[11px] text-ink-faint">仅自己可见</span>
        )}
      </div>

      {repostOpen && (
        <div className="mt-3 rounded-lg border border-line bg-surface-2/60 p-3">
          <p className="mb-1.5 text-[11px] text-ink-faint">
            转发生成一条新主题，标题自动为「转发：{post.title}」
          </p>
          <textarea
            value={repostText}
            onChange={(e) => setRepostText(e.target.value)}
            placeholder={`转评语（必填，≤${REPOST_MAX_CHARS} 字）`}
            rows={2}
            maxLength={REPOST_MAX_CHARS + 20}
            className="w-full resize-y rounded-lg border border-line bg-surface/70 px-2.5 py-1.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            {repostErr ? (
              <span className="text-xs text-ember">{repostErr}</span>
            ) : (
              <span className="font-mono text-[11px] tabular-nums text-ink-faint">
                {repostText.length}/{REPOST_MAX_CHARS}
              </span>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRepostOpen(false)}
                className="rounded-full px-3 py-1 text-xs text-ink-faint hover:text-ink"
              >
                取消
              </button>
              <button
                type="button"
                onClick={onRepost}
                disabled={repostBusy || !repostText.trim()}
                className="rounded-full bg-gold px-4 py-1 text-xs font-semibold text-on-gold transition-colors hover:bg-gold-soft disabled:cursor-not-allowed disabled:opacity-40"
              >
                {repostBusy ? "转发中…" : "发布转发"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function IconLike({ filled }: { filled?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
      aria-hidden
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.51 4.04 3 5.5l7 7Z" />
    </svg>
  );
}
function IconComment() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
      aria-hidden
    >
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}
function IconRepost() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
      aria-hidden
    >
      <path d="m17 2 4 4-4 4" />
      <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
      <path d="m7 22-4-4 4-4" />
      <path d="M21 13v1a4 4 0 0 1-4 4H3" />
    </svg>
  );
}
