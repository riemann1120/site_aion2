import { Suspense } from "react";
import { getUserById } from "@/lib/auth/dal";
import { getSessionUserId } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/db/schema";
import { getFeed } from "@/lib/weibo/dal";
import { FEED_PAGE_SIZE } from "@/lib/weibo/constants";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { Composer } from "@/components/weibo/Composer";
import { FeedList, FeedSkeleton } from "@/components/weibo/FeedList";

/**
 * /weibo（V1：发布 + feed；vblog_system.md §八）。
 *
 * - App Shell（R4/D19）：壳静态；登录态槽（Nav）、Composer、feed 各走 Suspense 流式。
 * - cacheComponents：searchParams 不能在壳里 await（blocking-prerender-runtime）——
 *   放进 Suspense 内的 FeedSlot 里消费（流式，壳不阻塞）。
 * - feed：getFeed（关注 UNION 自身；S2/S3 过滤；Q2 游标 id DESC）。
 * - 未登录：Composer 隐藏（登录弹窗在 Nav），feed 仍可读（viewerId=0 → 空态）。
 *   MVP：getFeed(userId=viewerId ?? 0)；V3 proxy.ts 守卫后 /weibo/* 全登录，退化消失。
 * - 游标：?cursor=<id>（FEED_PAGE_SIZE 条/页；「加载更多」链接）。
 */
function parseCursor(raw: string | string[] | undefined): number | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export default async function WeiboPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string | string[] }>;
}) {
  return (
    <>
      <Suspense fallback={<Nav user={null} />}>
        <WeiboNav />
      </Suspense>
      <main className="mx-auto w-full max-w-3xl flex-1 px-3 pb-16 pt-6 md:px-6">
        {/* 标题区 */}
        <div className="mb-4 flex items-end justify-between">
          <h1 className="text-h3 font-semibold tracking-wide text-ink">微博</h1>
          <span className="text-[11px] uppercase tracking-[0.28em] text-gold-soft/70">
            Aion 2 · Weibo
          </span>
        </div>

        {/* Composer（登录态槽内；未登录 → null） */}
        <Suspense fallback={null}>
          <ComposerSlot />
        </Suspense>

        {/* Feed（Suspense：骨架 ×3，R7；searchParams 在内部消费，壳不阻塞） */}
        <div className="mt-4">
          <Suspense fallback={<FeedSkeleton />}>
            <FeedSlot searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}

/** 登录态槽（与 HomeNav 同构） */
async function WeiboNav() {
  const uid = await getSessionUserId();
  const row = uid ? await getUserById(uid) : null;
  const user: SessionUser | null = row
    ? {
        id: row.id,
        username: row.username,
        role: row.role as SessionUser["role"],
        status: row.status as SessionUser["status"],
      }
    : null;
  return <Nav user={user} />;
}

/** Composer 槽：登录态才渲染（未登录 → null，登录入口在 Nav） */
async function ComposerSlot() {
  const uid = await getSessionUserId();
  if (uid === null) return null;
  return (
    <div className="mt-4">
      <Composer />
    </div>
  );
}

/** Feed 槽：searchParams 在此消费（Suspense 内 → 壳可预渲染）；未登录 viewerId=0 → 空态 */
async function FeedSlot({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string | string[] }>;
}) {
  const { cursor: rawCursor } = await searchParams;
  const cursor = parseCursor(rawCursor);
  const uid = (await getSessionUserId()) ?? 0;
  const { posts, nextCursor } = await getFeed({
    userId: uid,
    cursor,
    limit: FEED_PAGE_SIZE,
  });
  /* V2.5：viewer 用户名（乐观评论展示；未登录 → null） */
  const viewerRow = uid ? await getUserById(uid) : null;
  console.log("[weibo] feed:", {
    viewer: uid,
    cursor: cursor ?? null,
    posts: posts.length,
    nextCursor,
  });
  return (
    <FeedList
      posts={posts}
      initialNextCursor={nextCursor}
      viewerId={uid || null}
      viewerUsername={viewerRow?.username ?? null}
    />
  );
}
