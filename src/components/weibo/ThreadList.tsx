import Link from "next/link";
import type { ThreadSummary } from "@/lib/weibo/types";
import { categoryLabel } from "@/lib/weibo/constants";
import { fmtCstShort } from "@/lib/db/time";
import { Avatar } from "./Avatar";

/**
 * ThreadList（RSC）：论坛主题列表（NGA 结构，本站视觉）。
 *
 * 列结构（桌面）：标题 | 作者 | 回复 / 点赞 | 最后回复。
 * 移动端：标题 + 分类/标记独占一行，下方一行作者·回复·点赞·最后回复。
 * 高信息密度、无卡片网格、无装饰图标框——资料工具表面，阅读优先。
 */
export function ThreadList({ threads }: { threads: ThreadSummary[] }) {
  if (threads.length === 0) {
    return (
      <div className="rounded-xl border border-line bg-surface/70 px-6 py-14 text-center">
        <p className="text-sm text-ink-dim">还没有主题</p>
        <p className="mt-1.5 text-xs text-ink-faint">
          登录后点「发主题」，开个头吧
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface/70">
      {/* 表头（桌面） */}
      <div className="hidden grid-cols-[minmax(0,1fr)_8.5rem_6.5rem_10rem] items-center gap-3 border-b border-line bg-surface-2/50 px-4 py-2 text-[11px] text-ink-faint md:grid">
        <span>标题</span>
        <span>作者</span>
        <span className="text-right">回复 / 赞</span>
        <span className="text-right">最后回复</span>
      </div>

      <ul className="divide-y divide-line/70">
        {threads.map((t) => (
          <li key={t.id}>
            <ThreadRow thread={t} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ThreadRow({ thread: t }: { thread: ThreadSummary }) {
  const lastTime = fmtCstShort(t.lastReplyAt);
  const hasReply = t.lastReplyUserId !== null && t.counts.comment > 0;

  return (
    <article className="px-4 py-3 transition-colors hover:bg-surface-2/40">
      {/* 桌面行 */}
      <div className="hidden grid-cols-[minmax(0,1fr)_8.5rem_6.5rem_10rem] items-center gap-3 md:grid">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge>{categoryLabel(t.category)}</Badge>
            {t.isPinned && <Badge emphasis>置顶</Badge>}
            {t.repostOfId !== null && <Badge>转</Badge>}
            {t.isLocked && <Badge>锁</Badge>}
            {t.visibility === "private" && <Badge>仅自己</Badge>}
            <Link
              href={`/forum/${t.id}`}
              className="truncate text-sm font-medium text-ink transition-colors hover:text-gold-soft"
            >
              {t.title}
            </Link>
            {t.imageCount > 0 && (
              <span className="shrink-0 text-[10px] text-ink-faint" title={`${t.imageCount} 张图`}>
                [图{t.imageCount}]
              </span>
            )}
          </div>
          {t.tags.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {t.tags.map((tag) => (
                <Link
                  key={tag.id}
                  href={`/topic/${tag.slug}`}
                  className="text-[11px] text-gold-soft/70 transition-colors hover:text-gold-soft"
                >
                  {tag.name}
                </Link>
              ))}
            </div>
          )}
        </div>

        <Link
          href={`/u/${t.author.vblogId}`}
          className="flex min-w-0 items-center gap-1.5 text-xs text-ink-dim transition-colors hover:text-gold-soft"
        >
          <Avatar
            avatar={t.author.avatar}
            username={t.author.username}
            size="xs"
          />
          <span className="truncate">{t.author.username}</span>
        </Link>

        <div className="text-right font-mono text-xs tabular-nums text-ink-dim">
          <span title="回复数">{t.counts.comment}</span>
          <span className="mx-1 text-ink-faint/50">/</span>
          <span title="点赞数">{t.counts.like}</span>
        </div>

        <div className="text-right text-[11px] text-ink-faint">
          <div className="tabular-nums">{lastTime}</div>
          {hasReply && (
            <div className="truncate text-ink-dim">
              {t.lastReplyUsername}
            </div>
          )}
        </div>
      </div>

      {/* 移动端行 */}
      <div className="md:hidden">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge>{categoryLabel(t.category)}</Badge>
          {t.isPinned && <Badge emphasis>置顶</Badge>}
          {t.repostOfId !== null && <Badge>转</Badge>}
          <Link
            href={`/forum/${t.id}`}
            className="min-w-0 break-words text-sm font-medium text-ink transition-colors hover:text-gold-soft"
          >
            {t.title}
          </Link>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-faint">
          <Link
            href={`/u/${t.author.vblogId}`}
            className="text-ink-dim hover:text-gold-soft"
          >
            {t.author.username}
          </Link>
          <span className="font-mono tabular-nums">
            回复 {t.counts.comment} / 赞 {t.counts.like}
          </span>
          <span className="tabular-nums">
            {hasReply ? `${lastTime} ${t.lastReplyUsername}` : lastTime}
          </span>
        </div>
        {t.tags.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {t.tags.map((tag) => (
              <Link
                key={tag.id}
                href={`/topic/${tag.slug}`}
                className="text-[11px] text-gold-soft/70 hover:text-gold-soft"
              >
                {tag.name}
              </Link>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

function Badge({
  children,
  emphasis = false,
}: {
  children: React.ReactNode;
  emphasis?: boolean;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded border px-1.5 py-px text-[10px] leading-4 ${
        emphasis
          ? "border-gold/50 bg-gold/15 text-gold-soft"
          : "border-line text-ink-faint"
      }`}
    >
      {children}
    </span>
  );
}
