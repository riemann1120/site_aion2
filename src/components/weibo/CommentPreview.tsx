"use client";

import { useState } from "react";
import Link from "next/link";
import type { FeedComment } from "@/lib/weibo/types";

/**
 * CommentPreview（"use client"，V2.5）：feed 卡片底部评论预览。
 *
 * - 展示 hydrate 取的最新 ≤3 条（id DESC = 新在前）；无评论 → 「还没有评论」引导。
 * - 每条：首字母圆徽 + 用户名 + 时间（createdAtLabel，服务端 fmtCst；Date 经
 *   RSC→client 序列化会变字符串，故不用 createdAt）+ 正文（line-clamp-2）。
 * - 「共 N 条」→ /weibo/<postId>（评论区全量在详情页）。
 * - 展开：默认 2 条；「查看全部 N 条」展开至全部（≤3）。
 */
export function CommentPreview({
  postId,
  comments,
  total,
}: {
  postId: number;
  comments: FeedComment[];
  total: number;
}) {
  const [open, setOpen] = useState(false);
  const shown = open ? comments : comments.slice(0, 2);

  if (comments.length === 0) {
    return (
      <div className="mt-2.5 rounded-xl border border-line bg-surface-2/40 px-3 py-2">
        <Link
          href={`/weibo/${postId}`}
          className="text-xs text-ink-faint transition-colors hover:text-gold-soft"
        >
          还没有评论 · 来说点什么
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-2.5 rounded-xl border border-line bg-surface-2/40 px-3 py-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium tracking-wide text-ink-dim">
          评论（{total}）
        </span>
        {total > shown.length && (
          <Link
            href={`/weibo/${postId}`}
            className="text-[11px] text-gold-soft/80 transition-colors hover:text-gold-soft"
          >
            共 {total} 条
          </Link>
        )}
      </div>

      <ul className="mt-1.5 space-y-1.5">
        {shown.map((c) => (
          <li key={c.id} className="flex items-start gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-[9px] font-semibold text-gold-soft">
              {c.username.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-1.5">
                <span className="shrink-0 text-[11px] font-medium text-ink-dim">
                  {c.username}
                </span>
                <span className="shrink-0 text-[10px] text-ink-faint">
                  {c.createdAtLabel}
                </span>
              </div>
              <p className="line-clamp-2 whitespace-pre-wrap break-words text-xs leading-relaxed text-ink">
                {c.content}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {comments.length > shown.length && (
        <div className="mt-1.5 text-center">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-full px-2.5 py-0.5 text-[11px] text-ink-faint transition-colors hover:text-ink"
          >
            {open ? "收起" : `查看全部 ${comments.length} 条`}
          </button>
        </div>
      )}
    </div>
  );
}