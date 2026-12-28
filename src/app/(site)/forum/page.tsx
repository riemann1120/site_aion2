import Link from "next/link";
import { Suspense } from "react";
import { getSessionUserId } from "@/lib/auth/session";
import { getThreads } from "@/lib/weibo/dal";
import { CATEGORIES, THREAD_PAGE_SIZE, isValidCategory } from "@/lib/weibo/constants";
import { Footer } from "@/components/Footer";
import { NavPath } from "@/components/NavPath";
import { ThreadList } from "@/components/weibo/ThreadList";
import { Pagination } from "@/components/weibo/Pagination";

/**
 * /forum — 论坛主题列表（NGA 结构：先罗列标题，再进主题看内容与楼层）。
 *
 * - App Shell（cacheComponents）：壳静态；searchParams 在 Suspense 内的 BoardSlot 消费。
 * - ?cat=<category>&sort=last|new&page=<n>；置顶优先，默认按最后回复倒序。
 * - 匿名可读；登录入口在 Nav，「发主题」按钮链到 /forum/new（proxy 守卫）。
 */
export const metadata = { title: "论坛" };

type SearchParams = Promise<{
  cat?: string | string[];
  sort?: string | string[];
  page?: string | string[];
}>;

function first(raw: string | string[] | undefined): string | undefined {
  return Array.isArray(raw) ? raw[0] : raw;
}

function parsePage(raw: string | string[] | undefined): number {
  const n = Number(first(raw));
  return Number.isInteger(n) && n > 0 ? n : 1;
}

function hrefOf(opts: {
  cat?: string;
  sort?: string;
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (opts.cat) sp.set("cat", opts.cat);
  if (opts.sort && opts.sort !== "last") sp.set("sort", opts.sort);
  if (opts.page && opts.page > 1) sp.set("page", String(opts.page));
  const qs = sp.toString();
  return qs ? `/forum?${qs}` : "/forum";
}

export default async function ForumPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <>
      <NavPath path="/forum" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-3 pb-16 pt-6 md:px-6">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h1 className="text-h3 font-semibold tracking-wide text-ink">论坛</h1>
            <p className="mt-1 text-xs text-ink-faint">
              按主题浏览 · 回复、点赞与转发照旧保留
            </p>
          </div>
          <Link
            href="/forum/new"
            className="shrink-0 rounded-full bg-gold px-4 py-1.5 text-xs font-semibold text-on-gold transition-colors hover:bg-gold-soft"
          >
            发主题
          </Link>
        </div>

        <Suspense fallback={<ForumSkeleton />}>
          <BoardSlot searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

/** 内容槽（Suspense 内消费 searchParams，壳可预渲染） */
async function BoardSlot({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const rawCat = first(sp.cat);
  const cat = rawCat && isValidCategory(rawCat) ? rawCat : undefined;
  const sort = first(sp.sort) === "new" ? "new" : "last";
  const page = parsePage(sp.page);
  const viewerId = (await getSessionUserId()) ?? undefined;

  const { threads, pageCount } = await getThreads({
    viewerId,
    category: cat,
    sort,
    page,
    limit: THREAD_PAGE_SIZE,
  });

  const catLink = (c?: string) => hrefOf({ cat: c, sort });
  const sortLink = (s: "last" | "new") => hrefOf({ cat, sort: s });

  return (
    <div className="space-y-3">
      {/* 分类筛选 */}
      <nav
        aria-label="分类"
        className="flex flex-wrap items-center gap-1 border-b border-line pb-2"
      >
        <TabLink href={catLink()} active={cat === undefined}>
          全部
        </TabLink>
        {CATEGORIES.map((c) => (
          <TabLink key={c.key} href={catLink(c.key)} active={cat === c.key}>
            {c.label}
          </TabLink>
        ))}
      </nav>

      {/* 排序 */}
      <div className="flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-1">
          <SmallTabLink href={sortLink("last")} active={sort === "last"}>
            最后回复
          </SmallTabLink>
          <SmallTabLink href={sortLink("new")} active={sort === "new"}>
            最新发布
          </SmallTabLink>
        </div>
        <span className="text-[11px] text-ink-faint">
          第 {page} / {pageCount} 页
        </span>
      </div>

      <ThreadList threads={threads} />
      <Pagination
        page={page}
        pageCount={pageCount}
        basePath="/forum"
        query={{ cat, sort }}
      />
    </div>
  );
}

function TabLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`rounded-md px-2.5 py-1 text-xs transition-colors ${
        active
          ? "bg-gold/15 font-medium text-gold-soft"
          : "text-ink-dim hover:bg-surface/70 hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}

function SmallTabLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`rounded px-2 py-1 text-xs transition-colors ${
        active ? "text-gold-soft" : "text-ink-faint hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}

function ForumSkeleton() {
  return (
    <div aria-hidden className="space-y-2 motion-safe:animate-pulse">
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="rounded-xl border border-line bg-surface/70 px-4 py-3.5"
        >
          <div className="h-3.5 w-2/3 rounded bg-surface-2" />
          <div className="mt-2 h-2.5 w-1/3 rounded bg-surface-2" />
        </div>
      ))}
    </div>
  );
}
