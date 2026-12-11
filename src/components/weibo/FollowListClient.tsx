"use client";

/**
 * FollowListClient（V3，"use client"）：关注/粉丝列表 + 「加载更多」。
 *
 * - initialUsers/initialNextCursor = RSC 首屏（getFollowList/getFollowerList）；
 * - 「加载更多」（V3，追加式；同 FeedList）：cursor = 已加载末条 id →
 *   loadMoreFollowAction(kind, ownerUserId, cursor) → 追加到现有列表后面。
 * - 行 = FollowUserRow：首字母圆徽（avatar 预留）+ username + bio；
 *   username → /u/<username>（主页）。
 * - kind（follow/follower）+ ownerUserId（loadMore action 参数）。
 */
import { useState } from "react";
import Link from "next/link";
import type { FollowUserItem } from "@/lib/weibo/types";
import { loadMoreFollowAction } from "@/app/actions/weibo";

export type FollowListKind = "follow" | "follower";

/** ListSkeleton（R7：Suspense fallback，同 FeedList 骨架风格） */
export function ListSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface/70 px-4 py-3"
        >
          <span className="relative h-9 w-9 overflow-hidden rounded-full bg-surface-2">
            <span className="skel" />
          </span>
          <span className="flex flex-col gap-1.5">
            <span className="relative h-3 w-24 overflow-hidden rounded bg-surface-2">
              <span className="skel" />
            </span>
            <span className="relative h-2.5 w-16 overflow-hidden rounded bg-surface-2">
              <span className="skel" />
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function FollowListClient({
  kind,
  ownerUserId,
  initialUsers,
  initialNextCursor,
}: {
  kind: FollowListKind;
  /** owner userId（loadMore action 参数；RSC 取） */
  ownerUserId: number;
  initialUsers: FollowUserItem[];
  initialNextCursor: number | null;
}) {
  const [users, setUsers] = useState<FollowUserItem[]>(initialUsers);
  const [nextCursor, setNextCursor] = useState<number | null>(
    initialNextCursor,
  );
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function loadMore() {
    if (pending || nextCursor === null) return;
    setPending(true);
    setMessage(null);
    try {
      const res = await loadMoreFollowAction(kind, ownerUserId, nextCursor);
      if (res.ok) {
        setUsers((prev) => {
          const seen = new Set(prev.map((u) => u.userId));
          const fresh = res.users.filter((u) => !seen.has(u.userId));
          return [...prev, ...fresh];
        });
        setNextCursor(res.nextCursor);
      } else {
        setMessage(res.message);
      }
    } catch {
      setMessage("网络异常，请重试");
    } finally {
      setPending(false);
    }
  }

  if (users.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-surface/70 px-4 py-8 text-center md:px-5">
        <p className="text-sm text-ink-dim">
          {kind === "follow" ? "还没有关注任何人。" : "还没有粉丝。"}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {users.map((u) => (
          <li key={u.userId}>
            <FollowUserRow user={u} />
          </li>
        ))}
      </ul>

      {nextCursor !== null && (
        <div className="flex flex-col items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={loadMore}
            disabled={pending}
            className="rounded-full border border-gold/40 px-5 py-1.5 text-xs text-gold-soft transition-colors hover:border-gold/70 hover:bg-gold/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "加载中…" : "加载更多"}
          </button>
          {message && <span className="text-[11px] text-ember">{message}</span>}
        </div>
      )}
    </div>
  );
}

/** 单行（首字母圆徽 + username + bio；username → /u/<username>） */
function FollowUserRow({ user }: { user: FollowUserItem }) {
  const initial = user.username.slice(0, 1).toUpperCase();
  return (
    <Link
      href={`/u/${user.username}`}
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