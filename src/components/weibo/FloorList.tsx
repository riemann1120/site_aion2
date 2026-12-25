import Link from "next/link";
import type { FeedComment } from "@/lib/weibo/types";
import { fmtCst } from "@/lib/db/time";
import { Avatar } from "./Avatar";

/**
 * FloorList（RSC）：主题回复楼层列表（NGA 楼层结构）。
 * 每楼：左侧作者栏（桌面）/ 行内作者（移动），右侧楼层号 #N + 时间 + 正文。
 * 本期只做楼层展示，引用 / 楼中楼 / 楼层点赞留待下一期。
 */
export function FloorList({ comments }: { comments: FeedComment[] }) {
  if (comments.length === 0) {
    return (
      <div className="rounded-xl border border-line bg-surface/70 px-5 py-10 text-center">
        <p className="text-sm text-ink-dim">还没有回复</p>
        <p className="mt-1 text-xs text-ink-faint">来说点什么</p>
      </div>
    );
  }

  return (
    <ul className="space-y-2.5">
      {comments.map((c) => (
        <li
          key={c.id}
          id={`floor-${c.floor}`}
          className="flex gap-3 rounded-xl border border-line bg-surface/70 px-4 py-3.5 md:px-5"
        >
          {/* 作者栏（桌面） */}
          <div className="hidden w-24 shrink-0 flex-col items-start gap-1.5 border-r border-line/60 pr-3 md:flex">
            <Avatar avatar={c.avatar} username={c.username} size="sm" />
            <Link
              href={`/u/${c.vblogId}`}
              className="max-w-full truncate text-xs font-medium text-ink-dim transition-colors hover:text-gold-soft"
            >
              {c.username}
            </Link>
          </div>

          {/* 正文区 */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-gold-soft/80">
                #{c.floor}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-ink-faint">
                {fmtCst(c.createdAt)}
              </span>
            </div>

            {/* 移动端作者行 */}
            <div className="mt-1 flex items-center gap-1.5 md:hidden">
              <Avatar avatar={c.avatar} username={c.username} size="xs" />
              <Link
                href={`/u/${c.vblogId}`}
                className="truncate text-xs font-medium text-ink-dim hover:text-gold-soft"
              >
                {c.username}
              </Link>
            </div>

            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
              {c.content}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
