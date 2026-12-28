import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { getThreads, getTopicBySlug } from "@/lib/weibo/dal";
import { THREAD_PAGE_SIZE } from "@/lib/weibo/constants";
import { Footer } from "@/components/Footer";
import { ThreadList } from "@/components/weibo/ThreadList";
import { Pagination } from "@/components/weibo/Pagination";

/**
 * /topic/<slug> — 标签主题列表（复用 vblog_topic / vblog_post_topic，页码分页）。
 * slug = encodeURIComponent(name)；App Shell 壳静态，内容槽在 Suspense 内读参数。
 */
export const metadata = { title: "标签 · 论坛" };

function parsePage(raw: string | string[] | undefined): number {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

async function ContentSlot({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { slug } = await params;
  const { page: rawPage } = await searchParams;
  const page = parsePage(rawPage);
  const viewerId = (await getSessionUserId()) ?? undefined;

  const topic = await getTopicBySlug(slug);
  if (!topic) notFound();

  const { threads, pageCount } = await getThreads({
    tagId: topic.id,
    viewerId,
    page,
    limit: THREAD_PAGE_SIZE,
  });

  return (
    <div className="space-y-3">
      <div className="mb-4 flex items-end justify-between">
        <h1 className="text-h3 font-semibold tracking-wide text-ink">
          {topic.name}
        </h1>
        <Link
          href="/forum"
          className="text-[11px] uppercase tracking-[0.28em] text-gold-soft/70 transition-colors hover:text-gold-soft"
        >
          ← 论坛
        </Link>
      </div>

      <ThreadList threads={threads} />
      <Pagination
        page={page}
        pageCount={pageCount}
        basePath={`/topic/${slug}`}
      />
    </div>
  );
}

export default async function TopicPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  return (
    <>
      <main className="mx-auto w-full max-w-5xl flex-1 px-3 pb-16 pt-6 md:px-6">
        <Suspense fallback={<div className="h-40" aria-hidden />}>
          <ContentSlot params={params} searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
