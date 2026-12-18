import { Suspense } from "react";
import { getUserById } from "@/lib/auth/dal";
import { getSessionUserId } from "@/lib/auth/session";
import { extraAvatar, type UserInfoExtra } from "@/lib/auth/extra";
import { resolveAvatar } from "@/lib/avatar";
import { getFeed } from "@/lib/weibo/dal";
import { FEED_PAGE_SIZE } from "@/lib/weibo/constants";
import { Footer } from "@/components/Footer";
import { WeiboBoard } from "@/components/weibo/WeiboBoard";
import { FeedSkeleton } from "@/components/weibo/FeedList";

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
      <main className="mx-auto w-full max-w-3xl flex-1 px-3 pb-16 pt-6 md:px-6">
        {/* 标题区 */}
        <div className="mb-4 flex items-end justify-between">
          <h1 className="text-h3 font-semibold tracking-wide text-ink">微博</h1>
          <span className="text-[11px] uppercase tracking-[0.28em] text-gold-soft/70">
            Aion 2 · Weibo
          </span>
        </div>

        {/* Composer + feed（V2.5c：WeiboBoard 客户端桥持 posts state——发帖/转发/加载更多
            同走本地 state，乐观更新免整页 refresh；未登录仍可读 feed，Composer 隐藏） */}
        <div className="mt-4">
          <Suspense fallback={<FeedSkeleton />}>
            <BoardSlot searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}

/**
 * Board 槽（V2.5c）：searchParams 在此消费（Suspense 内 → 壳可预渲染）；
 * session + getFeed + viewerUsername 一次取齐 → WeiboBoard（客户端桥持 posts state）。
 * 未登录：viewerId=null → WeiboBoard 隐藏 Composer（feed 仍可读，viewerId=0 空态语义）。
 */
async function BoardSlot({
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
  /* V2.5：viewer 用户名 + 头像（乐观评论展示；未登录 → null） */
  const viewerRow = uid ? await getUserById(uid) : null;
  return (
    <WeiboBoard
      initialPosts={posts}
      initialNextCursor={nextCursor}
      viewerId={uid || null}
      viewerUsername={viewerRow?.username ?? null}
      viewerAvatar={
        viewerRow
          ? await resolveAvatar(
              viewerRow.id,
              extraAvatar(viewerRow.extra as UserInfoExtra | null | undefined),
            )
          : null
      }
      showComposer={uid !== null && uid !== 0}
    />
  );
}