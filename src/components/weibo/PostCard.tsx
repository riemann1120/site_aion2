import Link from "next/link";
import type { FeedPost, FeedPostMention } from "@/lib/weibo/types";
import { PostBody } from "./PostBody";
import { PostImages } from "./PostImages";
import { ActionBar } from "./ActionBar";
import { PostCardFooter } from "./PostCardFooter";
import { DeleteButton } from "./DeleteButton";
import { Avatar } from "./Avatar";

/** D24：提及 username → vblogId 映射（PostBody 链接 /u/<vblogId> 用）。
 *  vblogId 空（未解析）→ 不入表（PostBody 回退纯文本，不连坏链）。 */
function mentionVblogIds(
  mentions: FeedPostMention[] | undefined,
): Record<string, string> {
  const m: Record<string, string> = {};
  for (const x of mentions ?? []) if (x.vblogId) m[x.username] = x.vblogId;
  return m;
}

/**
 * PostCard（RSC，V1 + V2；第三十九轮表面类型化）：feed 单条微博。
 *
 * 表面形态按「内容类型」分三档（Slop Diagnostic 2026-12-18 P0：
 * 社交流误用资料页表面 —— 每条同形态卡片读起来像商品列表，不是社区动态）：
 *   - text  纯文本帖（无图、无转发、非长文）：**去卡片**，裸排在 feed 的分隔线之间
 *           （`<article>` 无边框无圆角，用 `<hr>` 节奏 + 紧凑行距）→ 信息流最轻的形态
 *   - media 有图帖 / 转发帖：保留卡片（图片与嵌套原博需要边界），
 *           `rounded-2xl border-line bg-surface/70`，与 text 帖形成形态对比
 *   - 长文帖（content 长度 > LONG_TEXT_THRESHOLD 且无图）：仍走 text，但保留卡片
 *           边框（长文需要阅读边界，避免大段文字"漂浮"在分隔线之间）
 *
 * - 头部：头像 + 用户名 + 时间（fmtCst）；链接 → /weibo/<id>（详情页，V2）
 * - 正文：PostBody（@/# 高亮，S5）
 * - 配图：PostImages（1/2/3–4 图网格）
 * - 转发（V2，D7）：repostOfId ≠ null → 原博卡片（RepostCard，嵌套不递归）
 * - 底栏：ActionBar（V2：点赞乐观 toggle / 评论框 / 转发框；未登录置灰）
 *
 * viewerId（V2）：由页面槽（weibo/page.tsx FeedSlot）从 session 下发；
 * null = 匿名（互动钮置灰）。
 *
 * onDeleted（V4，F11/D13）：作者自己删帖（DeleteButton）成功 → FeedList/SearchClient
 * 从本地列表移除该行（免整页 refresh；同 V2.5c 根因）。缺省 = 不渲染删除钮。
 */

/** 纯文本帖的形态阈值：内容长度超过此值视为"长文"，保留卡片边框。 */
const LONG_TEXT_THRESHOLD = 140;

/** 帖子表面形态（见文件头注释）。 */
export type PostSurface = "text" | "media" | "card";

function surfaceOf(post: FeedPost): PostSurface {
  const isRepost = post.repostOfId !== null && post.repost !== null;
  const hasMedia = post.images.length > 0;
  if (isRepost || hasMedia) return "media";
  if (post.content.length > LONG_TEXT_THRESHOLD) return "card";
  return "text";
}

export function PostCard({
  post,
  viewerId,
  viewerUsername,
  viewerAvatar,
  onReposted,
  onDeleted,
}: {
  post: FeedPost;
  viewerId: number | null;
  /** V2.5：viewer 用户名（乐观评论展示；未登录/未查 → null） */
  viewerUsername?: string | null;
  /** 头像：viewer 的 avatar（乐观评论展示；未登录/未查 → null） */
  viewerAvatar?: string | null;
  /** V2.5c：转发成功 → FeedList 插到 feed 顶部（feed 槽下发；详情页可省）。 */
  onReposted?: (p: FeedPost) => void;
  /** V4：作者删除成功 → 上层移除该行（缺省 = 无删除钮；详情页/搜索页可接）。 */
  onDeleted?: (postId: number) => void;
}) {
  const isRepost = post.repostOfId !== null && post.repost !== null;
  const surface = surfaceOf(post);

  /* 表面形态 → 外层容器样式。
     text 帖：无边框/无圆角/无底色 —— 裸排在 feed 流里，靠分隔线分节；
     media/card 帖：常规卡片（border-line + bg-surface/70）。 */
  const shell =
    surface === "text"
      ? "border-b border-line/60 pb-4 pt-1 first:pt-0 last:border-b-0"
      : "rounded-2xl border border-line bg-surface/70 px-4 py-3.5 md:px-5 md:py-4";

  return (
    <article className={shell}>
      {/* 头部 */}
      <header className="flex items-center gap-2.5">
        <Avatar avatar={post.avatar} username={post.username} />
        <span className="flex min-w-0 flex-col">
          <span className="flex items-center gap-1.5">
            <Link
              href={`/weibo/${post.id}`}
              className="truncate text-sm font-medium text-ink transition-colors hover:text-gold-soft"
            >
              {post.username}
            </Link>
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
          <span className="flex items-center gap-1.5 text-[11px] text-ink-faint">
            {isRepost && (
              <span className="inline-flex items-center gap-0.5">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3 w-3"
                  aria-hidden
                >
                  <path d="m17 2 4 4-4 4" />
                  <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
                  <path d="m7 22-4-4 4-4" />
                  <path d="M21 13v1a4 4 0 0 1-4 4H3" />
                </svg>
                转发
              </span>
            )}
            <Link
              href={`/weibo/${post.id}`}
              className="transition-colors hover:text-ink-dim"
            >
              {post.createdAtLabel}
            </Link>
          </span>
        </span>
        {/* V4（F11/D13）：作者删除钮（仅当上层接了 onDeleted 且 viewer = 作者） */}
        {onDeleted && viewerId !== null && post.userId === viewerId && (
          <DeleteButton postId={post.id} onDeleted={onDeleted} />
        )}
      </header>

      {/* 正文 */}
      <div className={surface === "text" ? "mt-2" : "mt-2.5"}>
        <PostBody
          content={post.content}
          mentionVblogIds={mentionVblogIds(post.mentions)}
        />
      </div>

      {/* 配图 */}
      <PostImages images={post.images} />

      {/* 转发原博卡片（V2，D7；嵌套一层，不递归） */}
      {isRepost && post.repost && <RepostCard repost={post.repost} />}

      {/* 底栏（V2：ActionBar 互动；V2.5：feed 卡片经 PostCardFooter 桥接评论预览，
          详情页/转发行 latestComments 缺省 → 裸 ActionBar。勿在上方再渲一个 ActionBar，
          否则 feed 卡片出现双底栏——点赞/评论/转发重复两行） */}
      {post.latestComments !== undefined ? (
        <PostCardFooter
          post={post}
          viewerId={viewerId}
          viewerUsername={viewerUsername}
          viewerAvatar={viewerAvatar}
          onReposted={onReposted}
          surface={surface === "text" ? "text" : "card"}
        />
      ) : (
        <ActionBar
          post={post}
          viewerId={viewerId}
          onReposted={onReposted}
          surface={surface === "text" ? "text" : "card"}
        />
      )}
    </article>
  );
}

/**
 * RepostCard（V2，D7）：转发行内嵌的原博摘要卡片。
 * - 头部：原博作者 + 时间；正文截两行；配图缩略（≤4）
 * - 点击 → 原博详情页 /weibo/<原博id>
 */
function RepostCard({ repost }: { repost: FeedPost }) {
  return (
    <Link
      href={`/weibo/${repost.id}`}
      className="mt-2.5 block rounded-xl border border-line bg-surface-2/50 px-3 py-2.5 transition-colors hover:border-gold/30"
    >
      <div className="flex items-center gap-2">
        <Avatar avatar={repost.avatar} username={repost.username} size="sm" />
        <span className="min-w-0 truncate text-xs font-medium text-ink-dim">
          {repost.username}
        </span>
        <span className="ml-auto shrink-0 text-[10px] text-ink-faint">
          {repost.createdAtLabel}
        </span>
      </div>
      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-dim">
        {repost.content}
      </p>
      {repost.images.length > 0 && (
        <div className="mt-1.5 flex gap-1.5">
          {repost.images.slice(0, 4).map((img) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={img.url}
              src={img.thumbUrl ?? img.url}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-12 w-12 rounded-md border border-line object-cover"
            />
          ))}
        </div>
      )}
    </Link>
  );
}