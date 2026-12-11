"use client";

/**
 * SearchClient（"use client"，V4；§6.6 `/search?q=`）：搜索页的客户端主体。
 *
 * - q/tab 来自 URL（RSC 下发 initial* props）；「搜索」提交 = router.push
 *   （?q=&tab=）→ 服务端首屏重取（SearchClient 以新 initial* 重挂载，state 重置）。
 *   不用 useFormState——URL 同步可分享/可回退，且与 App Shell 的流式语义一致。
 * - Tab（微博 | 用户）：客户端切换（tab state；URL ?tab= 同步经 push 回写，
 *   分享链接直达对应 tab）。
 * - 微博 tab：PostCard 列表（withComments hydrate，与 feed 同卡）；
 *   「加载更多」= loadMoreSearchAction（追加式，去重按 id，同 FeedList 模式）。
 * - 用户 tab：SearchUserRow 列表；「加载更多」= loadMoreSearchUsersAction。
 * - 删除钮（V4 F11）：PostCard onDeleted → 本地列表移除（免整页 refresh）。
 * - 空态：q 非空无结果 → 「没有找到」卡；q 空 → 引导文案（搜索框提示）。
 */
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FeedPost, SearchUserItem } from "@/lib/weibo/types";
import {
  loadMoreSearchAction,
  loadMoreSearchUsersAction,
  type LoadMoreSearchUsersResult,
} from "@/app/actions/weibo";
import { PostCard } from "@/components/weibo/PostCard";
import { Icon } from "@/components/icons";
import { SEARCH_MAX_CHARS } from "@/lib/weibo/constants";

export type SearchTab = "post" | "user";

export function SearchClient({
  q,
  initialTab,
  initialPosts,
  initialNextCursor,
  initialUsers,
  initialUsersNextCursor,
  viewerId,
  viewerUsername,
}: {
  /** 已 trim+截断的查询词（RSC 归一后下发） */
  q: string;
  initialTab: SearchTab;
  initialPosts: FeedPost[];
  initialNextCursor: number | null;
  initialUsers: SearchUserItem[];
  initialUsersNextCursor: number | null;
  viewerId: number | null;
  viewerUsername?: string | null;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<SearchTab>(initialTab);
  const [input, setInput] = useState(q);
  const [posts, setPosts] = useState<FeedPost[]>(initialPosts);
  const [nextCursor, setNextCursor] = useState<number | null>(initialNextCursor);
  const [users, setUsers] = useState<SearchUserItem[]>(initialUsers);
  const [usersNextCursor, setUsersNextCursor] = useState<number | null>(
    initialUsersNextCursor,
  );
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  /* 「搜索」提交：URL 驱动（?q=&tab=）→ 服务端重取首屏。
     q 空 → 不带 q（回到引导态）。
     ⚠️ 同 URL push（如改词后词相同、或当前已在 ?q=&tab=）不触发 RSC 重取
     （Next 视为无变化，结果区停旧 state）→ 整页导航兜底（刷新重取）。 */
  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const query = input.trim().slice(0, SEARCH_MAX_CHARS);
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    params.set("tab", tab);
    const href = `/search?${params.toString()}`;
    if (href === window.location.pathname + window.location.search) {
      /* 同 URL（如改词后词相同）push 不触发 RSC 重取 → 整页导航兜底 */
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(href);
    } else {
      router.push(href);
    }
  }

  /* Tab 切换：本地即时切（保留已加载结果）；URL 同步（push，可分享）。
     两 tab 的数据各自独立缓存于本地 state——切换不重取，「搜索」才重取。 */
  function onTab(t: SearchTab) {
    if (t === tab) return;
    setTab(t);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    params.set("tab", t);
    router.replace(`/search?${params.toString()}`, { scroll: false });
  }

  /* 微博 tab「加载更多」（追加式，同 FeedList：去重按 id） */
  async function loadMorePosts() {
    if (loading || nextCursor === null || !q) return;
    setLoading(true);
    setErr(null);
    try {
      const res = await loadMoreSearchAction(q, nextCursor);
      if (res.ok) {
        const have = new Set(posts.map((p) => p.id));
        const fresh = res.posts.filter((p) => !have.has(p.id));
        setPosts((prev) => [...prev, ...fresh]);
        setNextCursor(res.nextCursor);
      } else {
        setErr(res.message);
      }
    } catch {
      setErr("网络异常，请重试");
    }
    setLoading(false);
  }

  /* 用户 tab「加载更多」（追加式，同模式） */
  async function loadMoreUsers() {
    if (loading || usersNextCursor === null || !q) return;
    setLoading(true);
    setErr(null);
    try {
      const res: LoadMoreSearchUsersResult = await loadMoreSearchUsersAction(
        q,
        usersNextCursor,
      );
      if (res.ok) {
        const have = new Set(users.map((u) => u.userId));
        const fresh = res.users.filter((u) => !have.has(u.userId));
        setUsers((prev) => [...prev, ...fresh]);
        setUsersNextCursor(res.nextCursor);
      } else {
        setErr(res.message);
      }
    } catch {
      setErr("网络异常，请重试");
    }
    setLoading(false);
  }

  const hasQuery = q.length > 0;
  const emptyPosts = hasQuery && tab === "post" && posts.length === 0;
  const emptyUsers = hasQuery && tab === "user" && users.length === 0;

  return (
    <div className="space-y-4">
      {/* 搜索框（表单；提交 = URL 驱动重取） */}
      <form onSubmit={onSubmit} role="search" className="flex gap-2">
        <label htmlFor="search-input" className="sr-only">
          搜索微博或用户
        </label>
        <span className="relative min-w-0 flex-1">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint"
          />
          <input
            id="search-input"
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="搜索微博内容或用户名…"
            maxLength={SEARCH_MAX_CHARS}
            autoComplete="off"
            className="w-full rounded-full border border-line bg-surface/70 py-2 pl-10 pr-4 text-sm text-ink placeholder:text-ink-faint transition-colors focus:border-gold/50 focus:outline-none focus:ring-1 focus:ring-gold/40"
          />
        </span>
        <button
          type="submit"
          className="shrink-0 rounded-full bg-gold px-5 py-2 text-xs font-semibold text-abyss transition-all hover:bg-gold-soft hover:shadow-[0_0_18px_rgba(217,169,63,0.35)]"
        >
          搜索
        </button>
      </form>

      {/* Tab（微博 | 用户）：aria 语义（role=tablist） */}
      <div
        role="tablist"
        aria-label="搜索范围"
        className="flex gap-1 border-b border-line"
      >
        {(
          [
            { t: "post" as const, label: "微博" },
            { t: "user" as const, label: "用户" },
          ] as const
        ).map(({ t, label }) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => onTab(t)}
            className={`-mb-px rounded-t-lg border-b-2 px-4 py-2 text-sm transition-colors ${
              tab === t
                ? "border-gold-soft font-medium text-gold-soft"
                : "border-transparent text-ink-dim hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 结果区 */}
      {!hasQuery ? (
        <EmptyCard
          title="搜索微博与用户"
          body="输入关键词（≤50 字），按回车或点「搜索」。"
        />
      ) : emptyPosts || emptyUsers ? (
        <EmptyCard
          title={tab === "post" ? "没有找到相关微博" : "没有找到相关用户"}
          body={
            tab === "post"
              ? "换个关键词试试，或检查是否有错别字。"
              : "用户名支持部分匹配；换个关键词试试。"
          }
        />
      ) : tab === "post" ? (
        <>
          <div className="space-y-3">
            {posts.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                viewerId={viewerId}
                viewerUsername={viewerUsername}
                onDeleted={(id) =>
                  setPosts((prev) => prev.filter((x) => x.id !== id))
                }
              />
            ))}
          </div>
          {nextCursor !== null && (
            <MoreButton
              loading={loading}
              onClick={loadMorePosts}
              err={err}
            />
          )}
        </>
      ) : (
        <>
          <ul className="space-y-3">
            {users.map((u) => (
              <li key={u.userId}>
                <SearchUserRow user={u} />
              </li>
            ))}
          </ul>
          {usersNextCursor !== null && (
            <MoreButton
              loading={loading}
              onClick={loadMoreUsers}
              err={err}
            />
          )}
        </>
      )}
    </div>
  );
}

/* ── 用户行（首字母圆徽 + username + bio；→ /u/<vblogId>；同 FollowListClient 行） ── */
function SearchUserRow({ user }: { user: SearchUserItem }) {
  const initial = user.username.slice(0, 1).toUpperCase();
  return (
    <Link
      href={`/u/${user.vblogId}`}
      className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface/70 px-4 py-3 transition-colors hover:border-gold/30 md:px-5"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold/50 bg-gold/15 text-sm font-semibold text-gold-soft">
        {initial}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-ink">
          {user.username}
        </span>
        <span className="truncate text-xs text-ink-dim">
          {user.bio ?? ""}
        </span>
      </span>
    </Link>
  );
}

/* ── 「加载更多」（同 FeedList/FollowListClient 语言） ── */
function MoreButton({
  loading,
  onClick,
  err,
}: {
  loading: boolean;
  onClick: () => void;
  err: string | null;
}) {
  return (
    <div className="flex flex-col items-center gap-1.5 pt-1">
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className="rounded-full border border-gold/40 px-5 py-1.5 text-xs text-gold-soft transition-colors hover:border-gold/70 hover:bg-gold/10 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "加载中…" : "加载更多"}
      </button>
      {err && <span className="text-[11px] text-ember">{err}</span>}
    </div>
  );
}

/* ── 空态卡（q 空引导 / 无结果） ── */
function EmptyCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface/70 px-4 py-10 text-center md:px-5">
      <p className="text-sm text-ink-dim">{title}</p>
      <p className="mt-1.5 text-xs text-ink-faint">{body}</p>
    </div>
  );
}