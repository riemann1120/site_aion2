import Link from "next/link";
import { getSessionUserId } from "@/lib/auth/session";
import { searchThreads, searchUsers } from "@/lib/weibo/dal";
import { SEARCH_MAX_CHARS, THREAD_PAGE_SIZE } from "@/lib/weibo/constants";
import { Footer } from "@/components/Footer";
import { ThreadList } from "@/components/weibo/ThreadList";
import { Pagination } from "@/components/weibo/Pagination";
import { Avatar } from "@/components/weibo/Avatar";
import { Icon } from "@/components/icons";

/**
 * /search?q=&tab=post|user&page= — 搜索主题标题/正文与用户名（页码分页）。
 * 顶层 await searchParams → 整页动态渲染（首访即完整 HTML，见 V4.1 教训）。
 */
export const metadata = { title: "搜索 · 论坛" };
export const instant = false;

type SearchTab = "post" | "user";

function first(raw: string | string[] | undefined): string | undefined {
  return Array.isArray(raw) ? raw[0] : raw;
}

function normalizeQ(raw: string | string[] | undefined): string {
  return (first(raw) ?? "").trim().slice(0, SEARCH_MAX_CHARS);
}

function normalizeTab(raw: string | string[] | undefined): SearchTab {
  return first(raw) === "user" ? "user" : "post";
}

function parsePage(raw: string | string[] | undefined): number {
  const n = Number(first(raw));
  return Number.isInteger(n) && n > 0 ? n : 1;
}

function hrefOf(q: string, tab: SearchTab, page = 1): string {
  const sp = new URLSearchParams();
  if (q) sp.set("q", q);
  sp.set("tab", tab);
  if (page > 1) sp.set("page", String(page));
  return `/search?${sp.toString()}`;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    tab?: string | string[];
    page?: string | string[];
  }>;
}) {
  const sp = await searchParams;
  const q = normalizeQ(sp.q);
  const tab = normalizeTab(sp.tab);
  const page = parsePage(sp.page);
  const viewerId = (await getSessionUserId()) ?? undefined;

  const threadsRes =
    q && tab === "post"
      ? await searchThreads(q, viewerId, { page, limit: THREAD_PAGE_SIZE })
      : null;
  const usersRes =
    q && tab === "user"
      ? await searchUsers(q, { page, limit: THREAD_PAGE_SIZE })
      : null;

  return (
    <>
      <main className="mx-auto w-full max-w-4xl flex-1 px-3 pb-16 pt-6 md:px-6">
        <div className="mb-4 flex items-end justify-between gap-3">
          <h1 className="text-h3 font-semibold tracking-wide text-ink">
            搜索
            {q && (
              <span className="ml-2 text-base font-normal text-ink-dim">
                「{q}」
              </span>
            )}
          </h1>
          <Link
            href="/forum"
            className="text-[11px] uppercase tracking-[0.28em] text-gold-soft/70 transition-colors hover:text-gold-soft"
          >
            ← 论坛
          </Link>
        </div>

        <div className="space-y-4">
          {/* GET 表单：URL 驱动，可分享/回退 */}
          <form action="/search" method="get" role="search" className="flex gap-2">
            <input type="hidden" name="tab" value={tab} />
            <label htmlFor="search-input" className="sr-only">
              搜索主题或用户
            </label>
            <span className="relative min-w-0 flex-1">
              <Icon
                name="search"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint"
              />
              <input
                id="search-input"
                name="q"
                type="search"
                defaultValue={q}
                placeholder="搜索主题标题、正文或用户名…"
                maxLength={SEARCH_MAX_CHARS}
                autoComplete="off"
                className="w-full rounded-full border border-line bg-surface/70 py-2 pl-10 pr-4 text-sm text-ink placeholder:text-ink-faint transition-colors focus:border-gold/50 focus:outline-none focus:ring-1 focus:ring-gold/40"
              />
            </span>
            <button
              type="submit"
              className="shrink-0 rounded-full bg-gold px-5 py-2 text-xs font-semibold text-on-gold transition-colors hover:bg-gold-soft"
            >
              搜索
            </button>
          </form>

          {/* Tab（主题 | 用户） */}
          <div
            role="tablist"
            aria-label="搜索范围"
            className="flex gap-1 border-b border-line"
          >
            {(
              [
                { t: "post" as const, label: "主题" },
                { t: "user" as const, label: "用户" },
              ] as const
            ).map(({ t, label }) => (
              <Link
                key={t}
                role="tab"
                aria-selected={tab === t}
                href={hrefOf(q, t)}
                className={`-mb-px rounded-t-lg border-b-2 px-4 py-2 text-sm transition-colors ${
                  tab === t
                    ? "border-gold-soft font-medium text-gold-soft"
                    : "border-transparent text-ink-dim hover:text-ink"
                }`}
              >
                {label}
              </Link>
            ))}
          </div>

          {!q ? (
            <EmptyCard
              title="搜索主题与用户"
              body="输入关键词（≤50 字），按回车或点「搜索」。"
            />
          ) : tab === "post" ? (
            threadsRes && threadsRes.threads.length > 0 ? (
              <>
                <ThreadList threads={threadsRes.threads} />
                <Pagination
                  page={threadsRes.page}
                  pageCount={threadsRes.pageCount}
                  basePath="/search"
                  query={{ q, tab }}
                />
              </>
            ) : (
              <EmptyCard title="没有找到相关主题" body="换个关键词试试。" />
            )
          ) : usersRes && usersRes.users.length > 0 ? (
            <>
              <ul className="space-y-2.5">
                {usersRes.users.map((u) => (
                  <li key={u.userId}>
                    <Link
                      href={`/u/${u.vblogId}`}
                      className="flex items-center gap-2.5 rounded-xl border border-line bg-surface/70 px-4 py-3 transition-colors hover:border-gold/30"
                    >
                      <Avatar avatar={u.avatar} username={u.username} />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-medium text-ink">
                          {u.username}
                        </span>
                        <span className="truncate text-xs text-ink-dim">
                          {u.bio ?? ""}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Pagination
                page={usersRes.page}
                pageCount={usersRes.pageCount}
                basePath="/search"
                query={{ q, tab }}
              />
            </>
          ) : (
            <EmptyCard title="没有找到相关用户" body="用户名支持部分匹配。" />
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

function EmptyCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface/70 px-4 py-10 text-center">
      <p className="text-sm text-ink-dim">{title}</p>
      <p className="mt-1.5 text-xs text-ink-faint">{body}</p>
    </div>
  );
}
