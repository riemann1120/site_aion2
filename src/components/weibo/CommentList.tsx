import Link from "next/link";
import type { FeedComment } from "@/lib/weibo/types";

/**
 * CommentList（RSC，V2）：详情页评论列表。
 *
 * - 顺序：id ASC（正序阅读；与 getComments 游标一致）
 * - 头：首字母圆徽（小）+ 用户名 + 时间；正文 ≤1000 全量展示（无折叠，MVP）
 * - 用户名 → /weibo（V3 个人主页）；整条可点 → 详情页锚（MVP：无楼中楼）
 * - 空态：「还没有评论」引导
 */
export function CommentList({ comments }: { comments: FeedComment[] }) {
  if (comments.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-surface/70 px-5 py-8 text-center">
        <p className="text-sm text-ink-dim">还没有评论</p>
        <p className="mt-1 text-xs text-ink-faint">来说点什么</p>
      </div>
    );
  }

  return (
    <ul className="space-y-2.5">
      {comments.map((c) => {
        const initial = c.username.slice(0, 1).toUpperCase();
        return (
          <li
            key={c.id}
            className="rounded-2xl border border-line bg-surface/70 px-4 py-3"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-[10px] font-semibold text-gold-soft">
                {initial}
              </span>
              <Link
                href={`/weibo/${c.postId}`}
                className="min-w-0 truncate text-xs font-medium text-ink-dim transition-colors hover:text-gold-soft"
              >
                {c.username}
              </Link>
              <span className="ml-auto shrink-0 text-[10px] text-ink-faint">
                {c.createdAtLabel}
              </span>
            </div>
            <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
              {c.content}
            </p>
          </li>
        );
      })}
    </ul>
  );
}