import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { getThreads, getUserProfile } from "@/lib/weibo/dal";
import { THREAD_PAGE_SIZE } from "@/lib/weibo/constants";
import { Footer } from "@/components/Footer";
import { UserProfileCard } from "@/components/weibo/UserProfileCard";
import { ThreadList } from "@/components/weibo/ThreadList";
import { Pagination } from "@/components/weibo/Pagination";

/**
 * /u/<vblogId> — 个人主页（用户卡片 + 他的主题列表，页码分页）。
 * 路由标识 = vblog_id（不透明串）；显示名仍 username。
 */
export const metadata = { title: "个人主页 · 论坛" };

function parsePage(raw: string | string[] | undefined): number {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

async function ContentSlot({
  params,
  searchParams,
}: {
  params: Promise<{ vblogId: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { vblogId } = await params;
  const { page: rawPage } = await searchParams;
  const page = parsePage(rawPage);
  const viewerId = (await getSessionUserId()) ?? undefined;

  const profile = await getUserProfile(vblogId, viewerId);
  if (!profile) notFound();

  const { threads, pageCount } = await getThreads({
    userId: profile.user.id,
    viewerId,
    page,
    limit: THREAD_PAGE_SIZE,
  });
  const isSelf = viewerId !== undefined && viewerId === profile.user.id;

  return (
    <div className="space-y-3">
      <div className="mb-4 flex items-end justify-between">
        <h1 className="text-h3 font-semibold tracking-wide text-ink">
          {profile.user.username}
        </h1>
        <Link
          href="/forum"
          className="text-[11px] uppercase tracking-[0.28em] text-gold-soft/70 transition-colors hover:text-gold-soft"
        >
          ← 论坛
        </Link>
      </div>

      <UserProfileCard
        profile={profile}
        viewerId={viewerId ?? null}
        isSelf={isSelf}
      />

      <ThreadList threads={threads} />
      <Pagination
        page={page}
        pageCount={pageCount}
        basePath={`/u/${vblogId}`}
      />
    </div>
  );
}

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ vblogId: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  return (
    <>
      <main className="mx-auto w-full max-w-5xl flex-1 px-3 pb-16 pt-6 md:px-6">
        <Suspense fallback={<div className="h-48" aria-hidden />}>
          <ContentSlot params={params} searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
