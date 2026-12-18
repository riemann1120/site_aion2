"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  toggleLikeAction,
  createCommentAction,
  createRepostAction,
} from "@/app/actions/weibo";
import type { FeedComment, FeedPost } from "@/lib/weibo/types";
import { POST_MAX_CHARS } from "@/lib/weibo/constants";
import { fmtCst, nowCst } from "@/lib/db/time";
import { GoldDiamond } from "../icons";

/**
 * ActionBar（V2，"use client"）：PostCard 底栏互动。
 *
 * - 点赞：toggleLikeAction（乐观：先翻转 + 计数，失败回滚）。
 * - 评论：CommentBox 内联展开（textarea ≤1000，C8 无图）→ createCommentAction；
 *   成功 → 计数本地 +1（即时可见）+ router.refresh()（详情页 CommentList 重取）。
 * - 转发：RepostBox 内联展开（转评语必填 ≤200，D7）→ createRepostAction；
 *   成功 → router.refresh()。
 * - 未登录（viewerId = null）→ 三钮置灰（title 提示；登录入口在 Nav）。
 *
 * 规则 6：console [weibo] payload/result（同 Composer）。
 */
export function ActionBar({
  post,
  viewerId,
  onCommented,
  onReposted,
  viewerUsername,
  viewerAvatar,
  surface = "card",
}: {
  post: FeedPost;
  viewerId: number | null;
  /** V2.5：评论提交成功 → PostCardFooter 本地 state 回填预览（feed 卡片即时见新评论）。
   *  参数 = 乐观评论对象（id 负占位；用户名 = viewer 侧展示由上层定）。 */
  onCommented?: (c: FeedComment) => void;
  /** V2.5c：转发提交成功 → 上层把新转发行插到 feed 顶部（免整页 refresh）。
   *  参数 = action 返回的完整 FeedPost（含原博摘要 repost）。 */
  onReposted?: (p: FeedPost) => void;
  /** V2.5：viewer 用户名（乐观评论展示；未登录/未查 → null） */
  viewerUsername?: string | null;
  /** 头像：viewer 的 avatar（乐观评论展示；未登录/未查 → null） */
  viewerAvatar?: string | null;
  /** 第三十九轮（P0）：表面形态 —— "text" 帖无卡片包裹，rail 需自带 hairline
   *  与正文分隔；"card" 帖已有卡片边框，rail 不再画上边线（否则双线）。 */
  surface?: "text" | "card";
}) {
  const router = useRouter();
  const [liked, setLiked] = useState(post.likedByMe);
  const [likeCount, setLikeCount] = useState(post.counts.like);
  const [busy, setBusy] = useState(false);

  async function onLike() {
    if (viewerId === null || busy) return;
    setBusy(true);
    // 乐观先行
    const nextLiked = !liked;
    const nextCount = Math.max(likeCount + (nextLiked ? 1 : -1), 0);
    setLiked(nextLiked);
    setLikeCount(nextCount);

    const res = await toggleLikeAction(post.id);
    if (!res.ok) {
      // 回滚
      setLiked(!nextLiked);
      setLikeCount(likeCount);
    } else {
      setLiked(res.liked);
      setLikeCount(res.likeCount);
    }
    setBusy(false);
  }

  return (
    /* 第三十九轮（P0）：底栏 = 统一 action rail —— 三个互动钮排成一行，
       右侧留白；text 帖的 rail 上缘用 hairline 与正文分隔，
       card 帖已有卡片边框 → 不画上边线（避免双线）。
       无论哪种形态，互动钮都是"贴底一行"，不再各自独立成块。 */
    <footer
      className={`mt-3 flex flex-wrap items-center gap-1 text-[11px] text-ink-faint ${
        surface === "text" ? "border-t border-line/50 pt-2.5" : ""
      }`}
    >
      <LikeButton
        liked={liked}
        count={likeCount}
        disabled={viewerId === null}
        onClick={onLike}
      />
      <CommentButton
        postId={post.id}
        viewerId={viewerId}
        router={router}
        initialCount={post.counts.comment}
        onCommented={onCommented}
        authorUsername={viewerUsername}
        authorAvatar={viewerAvatar}
      />
      <RepostButton
        postId={post.id}
        viewerId={viewerId}
        router={router}
        onReposted={onReposted}
        initialCount={post.counts.repost}
      />
    </footer>
  );
}

/* ── 点赞钮 ───────────────────────────────────────────────── */

function LikeButton({
  liked,
  count,
  disabled,
  onClick,
}: {
  liked: boolean;
  count: number;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={disabled ? "登录后点赞" : liked ? "取消点赞" : "点赞"}
      aria-pressed={liked}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        liked
          ? "text-ember hover:bg-ember/10"
          : "hover:bg-surface-2 hover:text-ink"
      }`}
    >
      <IconLike filled={liked} />
      <span className="tabular-nums">{count}</span>
    </button>
  );
}

/* ── 评论钮 + 内联评论框 ──────────────────────────────────── */

function CommentButton({
  postId,
  viewerId,
  router,
  initialCount,
  onCommented,
  authorUsername,
  authorAvatar,
}: {
  postId: number;
  viewerId: number | null;
  router: ReturnType<typeof useRouter>;
  initialCount: number;
  onCommented?: (c: FeedComment) => void;
  /** V2.5：乐观评论对象的用户名（viewer 侧展示；PostCard 传入） */
  authorUsername?: string | null;
  /** 乐观评论对象的头像（viewer 的 extra.avatar；PostCard 传入） */
  authorAvatar?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /* 计数本地态：提交成功 +1，不等 router.refresh 回填（防「提交了没显示」） */
  const [count, setCount] = useState(initialCount);

  async function onSubmit() {
    const text = content.trim();
    if (!text || busy) return;
    setBusy(true);
    setErr(null);

    const fd = new FormData();
    fd.set("postId", String(postId));
    fd.set("content", text);

    const res = await createCommentAction(fd);
    if (res.ok) {
      setCount((c) => c + 1);
      setContent("");
      setOpen(false);
      /* V2.5：乐观评论对象（id 负占位；时间 = nowCst 伪 UTC；用户名由上层定） */
      if (onCommented) {
        const now = nowCst();
        onCommented({
          id: -Date.now(),
          postId,
          content: text,
          createdAt: now,
          createdAtLabel: fmtCst(now),
          userId: viewerId ?? 0,
          username: authorUsername ?? "我",
          avatar: authorAvatar ?? null,
        });
      }
      router.refresh();
    } else {
      setErr(res.message);
    }
    setBusy(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => viewerId !== null && setOpen((v) => !v)}
        disabled={viewerId === null}
        title={viewerId === null ? "登录后评论" : open ? "收起" : "评论"}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
      >
        <IconComment />
        {count > 0 && <span className="tabular-nums">{count}</span>}
      </button>
      {open && (
        <CommentBox
          value={content}
          onChange={setContent}
          onSubmit={onSubmit}
          busy={busy}
          err={err}
          onCancel={() => setOpen(false)}
        />
      )}
    </>
  );
}

function CommentBox({
  value,
  onChange,
  onSubmit,
  busy,
  err,
  onCancel,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  busy: boolean;
  err: string | null;
  onCancel: () => void;
}) {
  return (
    /* 第三十九轮（P0）：评论框在 action rail 里独占整行（basis-full） */
    <div className="mt-2 w-full basis-full rounded-xl border border-line bg-surface-2/60 p-2.5">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="评论（≤1000 字）"
        rows={2}
        className="w-full resize-y rounded-lg border border-line bg-surface/70 px-2.5 py-1.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40"
      />
      <div className="mt-1.5 flex items-center justify-between gap-2">
        {err ? <span className="text-xs text-ember">{err}</span> : <span />}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full px-3 py-1 text-xs text-ink-faint transition-colors hover:text-ink"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onSubmit}
            disabled={busy || !value.trim()}
            className="rounded-full bg-gold px-4 py-1 text-xs font-semibold text-on-gold transition-colors hover:bg-gold-soft disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? "提交中…" : "评论"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── 转发钮 + 内联转评语框 ────────────────────────────────── */

function RepostButton({
  postId,
  viewerId,
  router,
  onReposted,
  initialCount,
}: {
  postId: number;
  viewerId: number | null;
  router: ReturnType<typeof useRouter>;
  /** V2.5c：转发成功 → 上层插到 feed 顶部（action 返回完整 FeedPost）。 */
  onReposted?: (p: FeedPost) => void;
  /** V2.5c：转发计数（post.counts.repost；本地态，提交成功 +1，对称 CommentButton）。 */
  initialCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /* 计数本地态：提交成功 +1，不等 router.refresh 回填（防「转发了没显示」） */
  const [count, setCount] = useState(initialCount);

  async function onSubmit() {
    const text = content.trim();
    if (!text || busy) return;
    setBusy(true);
    setErr(null);

    const fd = new FormData();
    fd.set("postId", String(postId));
    fd.set("content", text);

    const res = await createRepostAction(fd);
    if (res.ok) {
      setContent("");
      setOpen(false);
      setCount((c) => c + 1);
      /* V2.5c：乐观插入——action 已返回完整转发行（含原博摘要）→ 上抛给
         FeedList 插到 feed 顶部，即时可见（免整页 refresh）。router.refresh()
         仍调，让原博 repost_count 等权威数据在后台回填（PostCardFooter 的
         latestComments 同步模式会随之覆盖本地乐观态）。 */
      if (onReposted && res.post) onReposted(res.post);
      router.refresh();
    } else {
      setErr(res.message);
    }
    setBusy(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => viewerId !== null && setOpen((v) => !v)}
        disabled={viewerId === null}
        title={viewerId === null ? "登录后转发" : open ? "收起" : "转发"}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
      >
        <IconRepost />
        {count > 0 && <span className="tabular-nums">{count}</span>}
      </button>
      {open && (
        <div className="mt-2 w-full basis-full rounded-xl border border-line bg-surface-2/60 p-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] text-ink-faint">
            <GoldDiamond className="h-1.5 w-1.5" />
            转评（必填，≤{POST_MAX_CHARS} 字）
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="说点什么…"
            rows={2}
            maxLength={POST_MAX_CHARS + 20}
            className="w-full resize-y rounded-lg border border-line bg-surface/70 px-2.5 py-1.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40"
          />
          <div className="mt-1.5 flex items-center justify-between gap-2">
            {err ? <span className="text-xs text-ember">{err}</span> : <span />}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full px-3 py-1 text-xs text-ink-faint transition-colors hover:text-ink"
              >
                取消
              </button>
              <button
                type="button"
                onClick={onSubmit}
                disabled={busy || !content.trim()}
                className="rounded-full bg-gold px-4 py-1 text-xs font-semibold text-on-gold transition-colors hover:bg-gold-soft disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? "提交中…" : "转发"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ── 底栏小图标（同 PostCard 族：24 viewBox，stroke 1.5） ── */

function IconRepost() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden>
      <path d="m17 2 4 4-4 4" />
      <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
      <path d="m7 22-4-4 4-4" />
      <path d="M21 13v1a4 4 0 0 1-4 4H3" />
    </svg>
  );
}
function IconComment() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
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