import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getUserById } from "@/lib/auth/dal";
import { extraAvatar } from "@/lib/auth/extra";
import type { UserInfoExtra } from "@/lib/auth/extra";
import { getSessionUserId } from "@/lib/auth/session";
import { getTopicBySlug, getTopicPosts } from "@/lib/weibo/dal";
import { FEED_PAGE_SIZE } from "@/lib/weibo/constants";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { FeedList, FeedSkeleton } from "@/components/weibo/FeedList";

/* ── V3：话题页（/topic/<slug>） ─────────────────────────────
 *
 * slug = encodeURIComponent(name)（uk_topic_slug；PostBody 话题链接 → /topic/<slug>）；
 * getTopicBySlug(slug) → 话题头（name/postCount；无 → notFound）；
 * getTopicPosts(topicId, viewerId) → public OR own-private（S2）+ 软删过滤（S3）；
 * 游标 id < cursor（id DESC，Q2）；「加载更多」= loadMoreTopicPostsAction（client）。
 *
 * App Shell（R4/D19，同 /weibo）：壳静态；Nav / 内容槽各走 Suspense 流式。
 */

export const metadata = { title: "话题 · 微博" };

function parseCursor(raw: string | string[] | undefined): number | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

/** 登录态槽（与 weibo/page.tsx WeiboNav 同构） */
async function TopicNav() {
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
 * 内容槽：params/searchParams 在此消费（Suspense 内 → 壳可预渲染；同 /weibo/[id]）；
 * slug → topic 头 + feed；viewerId（D24 RSC 取）。
 */
async function ContentSlot({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ cursor?: string | string[] }>;
}) {
  const { slug } = await params;
  const { cursor: rawCursor } = await searchParams;
  const cursor = parseCursor(rawCursor);
  const viewerId = (await getSessionUserId()) ?? undefined;

  const topic = await getTopicBySlug(slug);
  if (!topic) notFound();

  const feed = await getTopicPosts(topic.id, viewerId, {
    cursor,
    limit: FEED_PAGE_SIZE,
  });
  const viewerRow = viewerId ? await getUserById(viewerId) : null;

  return (
    <div className="space-y-3">
      {/* 标题区（同 /weibo；shell 不 await params → 移入内容槽）；
          标题 = topic.name（已含两侧 #；slug = encodeURIComponent(name) 不再包 #） */}
      <div className="mb-4 flex items-end justify-between">
        <h1 className="text-h3 font-semibold tracking-wide text-ink">
          {topic.name}
        </h1>
        <Link
          href="/weibo"
          className="text-[11px] uppercase tracking-[0.28em] text-gold-soft/70 transition-colors hover:text-gold-soft"
        >
          ← 微博
        </Link>
      </div>

      <FeedList
        initialPosts={feed.posts}
        initialNextCursor={feed.nextCursor}
        viewerId={viewerId ?? null}
        viewerUsername={viewerRow?.username ?? null}
        loadMoreTopicId={topic.id}
      />

      {feed.posts.length === 0 && (
        <div className="rounded-2xl border border-line bg-surface/70 px-4 py-8 text-center md:px-5">
          <p className="text-sm text-ink-dim">
            {topic.name} 还没有微博。
          </p>
        </div>
      )}
    </div>
  );
}

export default async function TopicPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ cursor?: string | string[] }>;
}) {
  return (
    <>
      <Suspense fallback={<Nav user={null} />}>
        <TopicNav />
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