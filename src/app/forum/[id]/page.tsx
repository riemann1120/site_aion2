import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { getFloors, getPost, getThreads } from "@/lib/weibo/dal";
import {
  categoryLabel,
  FLOOR_PAGE_SIZE,
  THREAD_PAGE_SIZE,
} from "@/lib/weibo/constants";
import { fmtCst } from "@/lib/db/time";
import { Footer } from "@/components/Footer";
import { Avatar } from "@/components/weibo/Avatar";
import { PostBody } from "@/components/weibo/PostBody";
import { PostImages } from "@/components/weibo/PostImages";
import { ThreadActions } from "@/components/weibo/ThreadActions";
import { DeleteButton } from "@/components/weibo/DeleteButton";
import { FloorList } from "@/components/weibo/FloorList";
import { ReplyEditor } from "@/components/weibo/ReplyEditor";
import { Pagination } from "@/components/weibo/Pagination";
import { ThreadList } from "@/components/weibo/ThreadList";

/**
 * /forum/[id] — 主题详情（主楼 + 楼层列表 + 回复框 + 转发主题）。
 *
 * - App Shell（cacheComponents）：壳静态；内容槽在 Suspense 内读 params/searchParams。
 * - ?page=<n> = 楼层分页（20 楼/页）；floor 从 1 起，楼主帖不入楼层。
 * - 404：不存在 / 软删 / 私有非作者。
 */
type Params = { params: Promise<{ id: string }> };
type SearchParams = Promise<{ page?: string | string[] }>;

function parsePositive(raw: string | string[] | undefined): number | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export default async function ForumThreadPage({
  params,
  searchParams,
}: Params & { searchParams: SearchParams }) {
  return (
    <>
      <main className="mx-auto w-full max-w-4xl flex-1 px-3 pb-16 pt-6 md:px-6">
        <nav className="mb-4 text-xs text-ink-faint">
          <Link
            href="/forum"
            className="rounded-sm transition-colors hover:text-gold-soft"
          >
            论坛
          </Link>
          <span className="mx-2 text-ink-faint/60">/</span>
          <span>正文</span>
        </nav>

        <Suspense fallback={<DetailSkeleton />}>
          <DetailSlot params={params} searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function DetailSlot({
  params,
  searchParams,
}: Params & { searchParams: SearchParams }) {
  const { id: rawId } = await params;
  const postId = parsePositive(rawId);
  if (postId === undefined) notFound();

  const sp = await searchParams;
  const page = parsePositive(sp.page) ?? 1;
  const uid = (await getSessionUserId()) ?? 0;

  const [post, floorsRes, repostsRes] = await Promise.all([
    getPost(postId, uid || null),
    getFloors({ postId, page, limit: FLOOR_PAGE_SIZE }),
    getThreads({ repostOfId: postId, limit: THREAD_PAGE_SIZE }),
  ]);
  if (!post) notFound();

  const mentionVblogIds: Record<string, string> = {};
  for (const m of post.mentions) {
    if (m.vblogId) mentionVblogIds[m.username] = m.vblogId;
  }

  return (
    <div className="space-y-6">
      {/* 主楼 */}
      <article className="rounded-xl border border-line bg-surface/70 px-4 py-4 md:px-6 md:py-5">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-faint">
          <Link
            href={`/forum?cat=${post.category}`}
            className="rounded border border-line px-1.5 py-px text-ink-dim transition-colors hover:border-gold/40 hover:text-gold-soft"
          >
            {categoryLabel(post.category)}
          </Link>
          {post.isPinned && (
            <span className="rounded border border-gold/50 bg-gold/15 px-1.5 py-px text-gold-soft">
              置顶
            </span>
          )}
          {post.repostOfId !== null && (
            <span className="rounded border border-line px-1.5 py-px">转</span>
          )}
          {post.visibility === "private" && (
            <span className="rounded border border-gold/40 bg-gold/10 px-1.5 py-px text-gold-soft">
              仅自己
            </span>
          )}
        </div>

        <h1 className="mt-2.5 text-xl font-semibold leading-snug text-ink md:text-2xl">
          {post.title}
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-faint">
          <Avatar avatar={post.avatar} username={post.username} size="sm" />
          <Link
            href={`/u/${post.vblogId}`}
            className="font-medium text-ink-dim transition-colors hover:text-gold-soft"
          >
            {post.username}
          </Link>
          <span className="font-mono tabular-nums">{fmtCst(post.createdAt)}</span>
          {uid !== 0 && post.userId === uid && (
            <DeleteButton postId={post.id} />
          )}
        </div>

        <div className="mt-4">
          <PostBody
            content={post.content}
            mentionVblogIds={mentionVblogIds}
          />
        </div>

        <PostImages images={post.images} />

        {/* 转发原帖摘要（一层） */}
        {post.repost && <RepostQuote repost={post.repost} />}

        {/* 标签 */}
        {post.topics.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {post.topics.map((t) => (
              <Link
                key={t.id}
                href={`/topic/${t.slug}`}
                className="text-xs text-gold-soft/70 transition-colors hover:text-gold-soft"
              >
                {t.name}
              </Link>
            ))}
          </div>
        )}

        <ThreadActions post={post} viewerId={uid || null} />
      </article>

      {/* 楼层区 */}
      <section id="replies" className="space-y-3">
        <div className="flex items-center justify-between gap-3 border-b border-line pb-2">
          <h2 className="text-sm font-semibold tracking-wide text-ink-dim">
            回复（<span className="font-mono tabular-nums">{floorsRes.total}</span>）
          </h2>
          <span className="text-[11px] text-ink-faint">
            第 {floorsRes.page} / {floorsRes.pageCount} 页
          </span>
        </div>

        <FloorList comments={floorsRes.comments} />
        <Pagination
          page={floorsRes.page}
          pageCount={floorsRes.pageCount}
          basePath={`/forum/${post.id}`}
        />

        {uid !== 0 ? (
          <div className="pt-2">
            <ReplyEditor
              postId={post.id}
              currentPage={floorsRes.page}
              locked={post.isLocked}
            />
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-surface/70 px-5 py-6 text-center text-sm text-ink-dim">
            登录后回复主题（登录入口在右上角）
          </div>
        )}
      </section>

      {/* 转发生成的主题 */}
      {repostsRes.total > 0 && (
        <section className="space-y-3">
          <h2 className="border-b border-line pb-2 text-sm font-semibold tracking-wide text-ink-dim">
            转发（<span className="font-mono tabular-nums">{post.counts.repost}</span>）
          </h2>
          <ThreadList threads={repostsRes.threads} />
        </section>
      )}
    </div>
  );
}

/** 转发原帖卡片（点击进入原帖详情） */
function RepostQuote({
  repost,
}: {
  repost: NonNullable<Awaited<ReturnType<typeof getPost>>>;
}) {
  return (
    <Link
      href={`/forum/${repost.id}`}
      className="mt-4 block rounded-lg border border-line bg-surface-2/50 px-3.5 py-3 transition-colors hover:border-gold/30"
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Avatar avatar={repost.avatar} username={repost.username} size="xs" />
        <span className="font-medium text-ink-dim">{repost.username}</span>
        <span className="font-mono text-[11px] text-ink-faint">
          {fmtCst(repost.createdAt)}
        </span>
      </div>
      <p className="mt-1.5 text-sm font-medium text-ink">{repost.title}</p>
      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-dim">
        {repost.content}
      </p>
    </Link>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden className="space-y-4 motion-safe:animate-pulse">
      <div className="h-44 rounded-xl bg-surface/70" />
      <div className="h-24 rounded-xl bg-surface/70" />
      <div className="h-24 rounded-xl bg-surface/70" />
    </div>
  );
}
