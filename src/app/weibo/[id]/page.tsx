import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { getComments, getPost, getReposts } from "@/lib/weibo/dal";
import { FEED_PAGE_SIZE } from "@/lib/weibo/constants";
import { Footer } from "@/components/Footer";
import { CommentList } from "@/components/weibo/CommentList";
import { FeedList, FeedSkeleton } from "@/components/weibo/FeedList";
import { PostCard } from "@/components/weibo/PostCard";

/**
 * /weibo/[id]（V2：详情页；vblog_system.md §八）。
 *
 * - App Shell（R4/D19）：壳静态；登录态槽（Nav）、内容各走 Suspense 流式。
 * - 内容：getPost（public OR own-private，S2）→ PostCard（复用，含 ActionBar）
 *   + CommentList（getComments，id ASC）+ 转发行（getReposts，id DESC）。
 * - 404：不存在 / 软删 / 私有非作者（notFound，与 db/item/[id] 同语义）。
 * - searchParams ?cursor=（转发行翻页，id DESC；评论区全量 MVP，不翻页）。
 */
type Params = { params: Promise<{ id: string }> };

function parseId(raw: string): number | undefined {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

function parseCursor(raw: string | string[] | undefined): number | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export default async function WeiboPostPage({
  params,
  searchParams,
}: Params & {
  searchParams: Promise<{ cursor?: string | string[] }>;
}) {
  return (
    <>
      <main className="mx-auto w-full max-w-3xl flex-1 px-3 pb-16 pt-6 md:px-6">
        {/* 面包屑 */}
        <nav className="mb-4 text-xs text-ink-faint">
          <Link
            href="/weibo"
            className="rounded-sm transition-colors hover:text-gold-soft"
          >
            微博
          </Link>
          <span className="mx-2 text-ink-faint/60">/</span>
          <span className="text-ink-dim">正文</span>
        </nav>

        <Suspense fallback={<PostDetailSkeleton />}>
          <PostDetail params={params} searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}


/** Skeleton：近似最终版式（卡片 + 评论列表），避免布局跳动 */
function PostDetailSkeleton() {
  return (
    <div aria-hidden className="space-y-4 motion-safe:animate-pulse">
      <div className="h-32 rounded-2xl bg-surface-2/70" />
      <div className="h-24 rounded-2xl bg-surface-2/50" />
      <div className="h-16 rounded-2xl bg-surface-2/50" />
    </div>
  );
}

/**
 * 正文槽（Suspense 内读 params）：
 * getPost → notFound（404）；viewer = uid ?? 0；转发行翻页 cursor。
 */
async function PostDetail({
  params,
  searchParams,
}: Params & {
  searchParams: Promise<{ cursor?: string | string[] }>;
}) {
  const { id: rawId } = await params;
  const postId = parseId(rawId);
  if (postId === undefined) notFound();

  const { cursor: rawCursor } = await searchParams;
  const cursor = parseCursor(rawCursor);
  const uid = (await getSessionUserId()) ?? 0;

  const [post, commentsRes, repostsRes] = await Promise.all([
    getPost(postId, uid || null),
    getComments({ postId, limit: FEED_PAGE_SIZE }),
    getReposts(postId, uid || null, { cursor, limit: FEED_PAGE_SIZE }),
  ]);
  if (!post) notFound();

  return (
    <div className="space-y-6">
      {/* 正文（复用 PostCard，含 ActionBar；viewerId 下发） */}
      <PostCard post={post} viewerId={uid || null} />

      {/* 评论区 */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-3 text-sm font-semibold tracking-widest text-ink-dim">
          <span
            aria-hidden
            className="h-px w-6 bg-gradient-to-r from-gold/70 to-transparent"
          />
          评论（{post.counts.comment}）
        </h2>
        <Suspense fallback={<FeedSkeleton />}>
          <CommentList comments={commentsRes.comments} />
        </Suspense>
      </section>

      {/* 转发行 */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-3 text-sm font-semibold tracking-widest text-ink-dim">
          <span
            aria-hidden
            className="h-px w-6 bg-gradient-to-r from-gold/70 to-transparent"
          />
          转发（{post.counts.repost}）
        </h2>
        {repostsRes.posts.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface/70 px-5 py-8 text-center">
            <p className="text-sm text-ink-dim">还没有转发</p>
          </div>
        ) : (
          <FeedList
            initialPosts={repostsRes.posts}
            initialNextCursor={repostsRes.nextCursor}
            viewerId={uid || null}
          />
        )}
      </section>
    </div>
  );
}