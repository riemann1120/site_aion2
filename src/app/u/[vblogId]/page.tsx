import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getUserById } from "@/lib/auth/dal";
import { extraAvatar } from "@/lib/auth/extra";
import type { UserInfoExtra } from "@/lib/auth/extra";
import { getSessionUserId } from "@/lib/auth/session";
import { getUserProfile, getUserPosts } from "@/lib/weibo/dal";
import { FEED_PAGE_SIZE } from "@/lib/weibo/constants";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { UserProfileCard } from "@/components/weibo/UserProfileCard";
import { FeedList, FeedSkeleton } from "@/components/weibo/FeedList";

/* ── V3：个人主页（/u/<vblogId>） ────────────────────────────
 *
 * D24（vblog_id）：路由标识 = vblog_id（不透明串）；显示名仍 username。
 * D24：登录态在 RSC 取（getSessionUserId → viewer）；
 * getUserProfile(vblogId, viewerId) → user + stats + isFollowing；
 * getUserPosts(targetUserId, viewerId) → public OR own-private（S2）；
 * 关注按钮 = UserProfileCard → FollowButton（client，toggleFollowAction）；
 * follow/follower 计数 → /u/<vblogId>/follow、/u/<vblogId>/follower（链接，
 * 列表页 = 登录守卫，action 层复验）。
 *
 * App Shell（R4/D19，同 /weibo）：壳静态；Nav / 内容槽各走 Suspense 流式。
 */

export const metadata = { title: "个人主页 · 微博" };

function parseCursor(raw: string | string[] | undefined): number | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

/** 登录态槽（与 weibo/page.tsx WeiboNav 同构） */
async function ProfileNav() {
  const uid = await getSessionUserId();
  const row = uid ? await getUserById(uid) : null;
  const user = row
    ? {
        id: row.id,
        username: row.username,
        vblogId: row.vblogId,
        role: row.role as "user" | "admin",
        status: row.status as "active" | "banned",
        avatar: extraAvatar(row.extra as UserInfoExtra | null | undefined),
        securityEmail: row.securityEmail ?? null,
      }
    : null;
  return <Nav user={user} />;
}

/**
 * 内容槽（V3）：params + searchParams 消费 → profile + feed；
 * viewerUsername（FeedList 乐观评论展示）。
 */
async function ContentSlot({
  params,
  searchParams,
}: {
  params: Promise<{ vblogId: string }>;
  searchParams: Promise<{ cursor?: string | string[] }>;
}) {
  const { vblogId } = await params;
  const { cursor: rawCursor } = await searchParams;
  const cursor = parseCursor(rawCursor);
  const viewerId = (await getSessionUserId()) ?? undefined;

  const profile = await getUserProfile(vblogId, viewerId);
  if (!profile) notFound();

  const feed = await getUserPosts(profile.user.id, viewerId, {
    cursor,
    limit: FEED_PAGE_SIZE,
  });
  const isSelf = viewerId !== undefined && viewerId === profile.user.id;
  const viewerRow = viewerId ? await getUserById(viewerId) : null;

  return (
    <div className="space-y-3">
      {/* 标题区（同 /weibo；shell 不 await params → 移入内容槽） */}
      <div className="mb-4 flex items-end justify-between">
        <h1 className="text-h3 font-semibold tracking-wide text-ink">
          {profile.user.username}
        </h1>
        <Link
          href="/weibo"
          className="text-[11px] uppercase tracking-[0.28em] text-gold-soft/70 transition-colors hover:text-gold-soft"
        >
          ← 微博
        </Link>
      </div>

      <UserProfileCard
        profile={profile}
        viewerId={viewerId ?? null}
        isSelf={isSelf}
      />

      <FeedList
        initialPosts={feed.posts}
        initialNextCursor={feed.nextCursor}
        viewerId={viewerId ?? null}
        viewerUsername={viewerRow?.username ?? null}
        loadMoreUserId={profile.user.id}
      />

      {feed.posts.length === 0 && (
        <EmptyState isSignedIn={viewerId !== undefined} isSelf={isSelf} />
      )}
    </div>
  );
}

/** 空态（个人主页无微博） */
function EmptyState({
  isSignedIn,
  isSelf,
}: {
  isSignedIn: boolean;
  isSelf: boolean;
}) {
  if (isSelf) {
    return (
      <div className="rounded-2xl border border-line bg-surface/70 px-4 py-8 text-center md:px-5">
        <p className="text-sm text-ink-dim">还没有发过微博。</p>
        <Link
          href="/weibo"
          className="mt-2 inline-block text-xs text-gold-soft underline decoration-gold/40 underline-offset-2 hover:text-gold"
        >
          去发第一条 →
        </Link>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-line bg-surface/70 px-4 py-8 text-center md:px-5">
      <p className="text-sm text-ink-dim">
        {isSignedIn ? "这个用户还没有发布微博。" : "这个用户还没有发布微博。"}
      </p>
    </div>
  );
}

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ vblogId: string }>;
  searchParams: Promise<{ cursor?: string | string[] }>;
}) {
  return (
    <>
      <Suspense fallback={<Nav user={null} />}>
        <ProfileNav />
      </Suspense>
      <main className="mx-auto w-full max-w-3xl flex-1 px-3 pb-16 pt-6 md:px-6">
        <Suspense fallback={<FeedSkeleton />}>
          <ContentSlot params={params} searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}