import { Suspense } from "react";
import Link from "next/link";
import { getUserById } from "@/lib/auth/dal";
import { extraAvatar } from "@/lib/auth/extra";
import type { UserInfoExtra } from "@/lib/auth/extra";
import { getSessionUserId } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/db/schema";
import { searchPosts, searchUsers } from "@/lib/weibo/dal";
import { FEED_PAGE_SIZE, SEARCH_MAX_CHARS } from "@/lib/weibo/constants";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { SearchClient, type SearchTab } from "@/components/weibo/SearchClient";

/* ── V4：搜索页（/search?q=；§6.6；MVP LIKE） ────────────────
 *
 * q（≤SEARCH_MAX_CHARS，trim）+ tab（post | user）走 searchParams；
 * searchPosts（S2 可见性门：public OR own-private；软删过滤 S3）/
 * searchUsers（username LIKE；游标 id DESC，Q2）。
 * V4.1：searchParams 顶层 await（脱离 Suspense 槽）→ 页面整体动态渲染（非 PPR）。
 * 原因：PPR 静态壳不含内容槽，首访靠 Suspense 流式段补（落地依赖 $RV/rAF），
 * 真机首访偶发不落地 → 首屏 skeleton、须刷新。提级后首访即完整 HTML。
 * Nav 登录态槽保留 Suspense（壳内流式，无碍）。
 *
 * URL 驱动：SearchClient「搜索」→ router.push(?q=&tab=) → 本槽重取（可分享/回退）。
 */

export const metadata = { title: "搜索 · 微博" };

/* V4.1：整段动态（instant=false）——searchParams 顶层 await 不进 App Shell，
 * 首访直接服务端完整渲染（无 Suspense 流式槽 → 无「首访 skeleton 不落地」）。
 * 代价：壳不再预渲染（/search 首屏 TTFB 略增，接受）。 */
export const instant = false;

/** q 归一（trim + 截断；同 action 侧规则——首屏与翻页一致）。 */
function normalizeQ(raw: string | string[] | undefined): string {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return (v ?? "").trim().slice(0, SEARCH_MAX_CHARS);
}

/** tab 归一（post | user；非法 → post）。 */
function normalizeTab(raw: string | string[] | undefined): SearchTab {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v === "user" ? "user" : "post";
}

/** 登录态槽（与各页 Nav 同构） */
async function SearchNav() {
  const uid = await getSessionUserId();
  const row = uid ? await getUserById(uid) : null;
  const user: SessionUser | null = row
    ? {
        id: row.id,
        username: row.username,
        vblogId: row.vblogId,
        role: row.role as SessionUser["role"],
        status: row.status as SessionUser["status"],
        avatar: extraAvatar(row.extra as UserInfoExtra | null | undefined),
        securityEmail: row.securityEmail ?? null,
      }
    : null;
  return <Nav user={user} />;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; tab?: string | string[] }>;
}) {
  /* 顶层 await：searchParams 消费脱离 Suspense 槽 → 页面整体动态渲染（非 PPR），
     首访即完整 HTML（避免流式段不落地 → skeleton 首屏）。 */
  const { q: rawQ, tab: rawTab } = await searchParams;
  const q = normalizeQ(rawQ);
  const tab = normalizeTab(rawTab);
  const viewerId = (await getSessionUserId()) ?? undefined;

  const postsRes = q
    ? await searchPosts(q, viewerId, { limit: FEED_PAGE_SIZE })
    : { posts: [], nextCursor: null };
  const usersRes = q
    ? await searchUsers(q, { limit: FEED_PAGE_SIZE })
    : { users: [], nextCursor: null };

  const viewerRow = viewerId ? await getUserById(viewerId) : null;

  return (
    <>
      <Suspense fallback={<Nav user={null} />}>
        <SearchNav />
      </Suspense>
      <main className="mx-auto w-full max-w-3xl flex-1 px-3 pb-16 pt-6 md:px-6">
        <div className="space-y-3">
          {/* 标题区（同 /weibo；shell 不 await searchParams → 移入内容槽） */}
          <div className="mb-4 flex items-end justify-between">
            <h1 className="text-h3 font-semibold tracking-wide text-ink">
              搜索
              {q && (
                <span className="ml-2 text-base font-normal text-ink-dim">
                  「{q}」
                </span>
              )}
            </h1>
            <Link
              href="/weibo"
              className="text-[11px] uppercase tracking-[0.28em] text-gold-soft/70 transition-colors hover:text-gold-soft"
            >
              ← 微博
            </Link>
          </div>

          <SearchClient
            key={`${q}|${tab}`} /* push 后 props 变 → key 变 → 重挂载重置 state（initialPosts/nextCursor 重新初始化） */
            q={q}
            initialTab={tab}
            initialPosts={postsRes.posts}
            initialNextCursor={postsRes.nextCursor}
            initialUsers={usersRes.users}
            initialUsersNextCursor={usersRes.nextCursor}
            viewerId={viewerId ?? null}
            viewerUsername={viewerRow?.username ?? null}
          />
        </div>
      </main>
      <Footer />
    </>
  );
}