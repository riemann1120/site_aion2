import type { FeedPost } from "@/lib/weibo/dal";
import { PostBody } from "./PostBody";
import { PostImages } from "./PostImages";

/**
 * PostCard（RSC，V1）：feed 单条微博卡片。
 *
 * - 头部：首字母圆徽（avatar 预留，extra.avatar 暂无）+ 用户名 + 时间（fmtCst）
 * - 正文：PostBody（@/# 高亮，S5）
 * - 配图：PostImages（1/2/3–4 图网格）
 * - 底栏：转发/评论/点赞计数（V1 静态展示；互动写路径 = V2）
 */
export function PostCard({ post }: { post: FeedPost }) {
  const initial = post.username.slice(0, 1).toUpperCase();

  return (
    <article className="rounded-2xl border border-line bg-surface/70 px-4 py-3.5 md:px-5 md:py-4">
      {/* 头部 */}
      <header className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold/50 bg-gold/15 text-sm font-semibold text-gold-soft">
          {initial}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-medium text-ink">
              {post.username}
            </span>
            {post.visibility === "private" && (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-gold/40 bg-gold/10 px-1.5 py-px text-[10px] text-gold-soft">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-2.5 w-2.5"
                  aria-hidden
                >
                  <rect x="5" y="11" width="14" height="9" rx="2" />
                  <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
                仅自己
              </span>
            )}
          </span>
          <span className="text-[11px] text-ink-faint">{post.createdAt}</span>
        </span>
      </header>

      {/* 正文 */}
      <div className="mt-2.5">
        <PostBody content={post.content} />
      </div>

      {/* 配图 */}
      <PostImages images={post.images} />

      {/* 底栏（V1：计数静态；互动按钮 = V2） */}
      <footer className="mt-3 flex items-center gap-5 text-[11px] text-ink-faint">
        <span className="inline-flex items-center gap-1">
          <IconRepost />
          {post.counts.repost}
        </span>
        <span className="inline-flex items-center gap-1">
          <IconComment />
          {post.counts.comment}
        </span>
        <span className="inline-flex items-center gap-1">
          <IconLike />
          {post.counts.like}
        </span>
      </footer>
    </article>
  );
}

/* 底栏小图标（内联，24 viewBox，stroke 1.5，与 icons.tsx 同族） */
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
function IconLike() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden>
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.51 4.04 3 5.5l7 7Z" />
    </svg>
  );
}
