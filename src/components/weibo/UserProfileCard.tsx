import Link from "next/link";
import type { ProfileResult } from "@/lib/weibo/types";
import { FollowButton } from "./FollowButton";

/**
 * UserProfileCard（RSC，V3）：个人主页头部卡（/u/<username>）。
 *
 * - 首字母圆徽（avatar 预留，extra.avatar 暂无，同 PostCard）+ username + bio；
 * - stats：微博数（user.postCount）/ 关注（followCount）/ 粉丝（followerCount）；
 *   follow/follower → 链接 /u/<username>/follow、/u/<username>/follower；
 * - FollowButton（client，乐观 toggle）：viewer ≠ self 且登录时才渲染；
 * - isSelf（本人视角）：无按钮，bio 显示「—」兜底。
 */
export function UserProfileCard({
  profile,
  viewerId,
  isSelf,
}: {
  profile: ProfileResult;
  viewerId: number | null;
  isSelf: boolean;
}) {
  const initial = profile.user.username.slice(0, 1).toUpperCase();

  return (
    <section className="rounded-2xl border border-line bg-surface/70 px-4 py-4 md:px-5 md:py-5">
      <div className="flex items-start gap-3.5">
        {/* 首字母圆徽（同 PostCard 头部；avatar 预留） */}
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-gold/50 bg-gold/15 text-lg font-semibold text-gold-soft">
          {initial}
        </span>

        <div className="min-w-0 flex-1">
          {/* username + FollowButton */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="truncate text-h3 font-semibold text-ink">
              {profile.user.username}
            </h2>
            {!isSelf && viewerId !== null && (
              <FollowButton
                userId={viewerId}
                targetUserId={profile.user.id}
                initialFollowing={profile.isFollowing}
              />
            )}
          </div>

          {/* bio */}
          <p className="mt-1 break-words text-sm text-ink-dim">
            {profile.user.bio ?? (isSelf ? "" : "这个人很懒，什么都没写")}
          </p>

          {/* stats：微博 / 关注 / 粉丝 */}
          <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <Stat label="微博" value={profile.stats.postCount} />
            <Stat
              label="关注"
              value={profile.stats.followCount}
              href={`/u/${profile.user.username}/follow`}
            />
            <Stat
              label="粉丝"
              value={profile.stats.followerCount}
              href={`/u/${profile.user.username}/follower`}
            />
          </dl>
        </div>
      </div>
    </section>
  );
}

/** stat 项（label + value；href = follow/follower 链接） */
function Stat({
  label,
  value,
  href,
}: {
  label: string;
  value: number;
  href?: string;
}) {
  if (href) {
    return (
      <div className="flex items-baseline gap-1.5">
        <dt className="text-ink-dim">{label}</dt>
        <dd>
          <Link
            href={href}
            className="font-semibold text-gold-soft underline decoration-gold/40 underline-offset-2 transition-colors hover:text-gold hover:decoration-gold"
          >
            {value}
          </Link>
        </dd>
      </div>
    );
  }
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-ink-dim">{label}</dt>
      <dd className="font-semibold text-ink">{value}</dd>
    </div>
  );
}