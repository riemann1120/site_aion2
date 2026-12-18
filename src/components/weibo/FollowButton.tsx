"use client";

/**
 * FollowButton（V3，"use client"）：关注/取关按钮（toggleFollowAction）。
 *
 * - 乐观先行：点击 → following 翻转（本地 state）→ action → 失败回滚（同 toggleLike）。
 * - pending 中 disabled（防连点）。
 * - 'self'（自关，action 层拒）→ 不弹错，直接不翻转（UI 层判）。
 * - 'auth'（未登录，action 层拒）→ 按钮置灰（未登录不显示，但兜底）。
 */
import { useState } from "react";
import { toggleFollowAction } from "@/app/actions/weibo";

export function FollowButton({
  userId,
  targetUserId,
  initialFollowing,
}: {
  userId: number | null;
  targetUserId: number;
  initialFollowing: boolean;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function toggle() {
    if (pending) return;
    if (userId === null) return; // 未登录（兜底；按钮本身隐藏）

    const prev = following;
    setFollowing(!prev);
    setPending(true);
    setMessage(null);
    try {
      const res = await toggleFollowAction(targetUserId);
      if (res.ok) {
        setFollowing(res.following);
      } else {
        // 回滚（同 toggleLike）；'self' 静默（自关 = 无意义，UI 层判不显示）
        setFollowing(prev);
        setMessage(
          res.error === "self"
            ? null
            : res.error === "rate-limit"
              ? "操作过于频繁，请稍后再试"
              : "操作失败，请重试",
        );
      }
    } catch {
      setFollowing(prev);
      setMessage("网络异常，请重试");
    } finally {
      setPending(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        disabled={pending || userId === null}
        aria-pressed={following}
        className={`rounded-full border px-3 py-1 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          following
            ? "border-line text-ink-dim hover:border-ember/50 hover:text-ember"
            : "border-gold/50 bg-gold/15 text-gold-soft hover:border-gold/70 hover:bg-gold/25"
        }`}
      >
        {following ? "已关注" : "关注"}
      </button>
      {message && (
        <span className="text-[11px] text-ember">{message}</span>
      )}
    </span>
  );
}