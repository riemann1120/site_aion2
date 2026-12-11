import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { userInfo } from "@/lib/db/schema";
import { getUserById } from "@/lib/auth/dal";
import { extraAvatar } from "@/lib/auth/extra";
import type { UserInfoExtra } from "@/lib/auth/extra";
import { getSessionUserId } from "@/lib/auth/session";
import { getFollowList, getFollowerList } from "@/lib/weibo/dal";
import { FEED_PAGE_SIZE } from "@/lib/weibo/constants";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import {
  FollowListClient,
  ListSkeleton,
  type FollowListKind,
} from "@/components/weibo/FollowListClient";

/* ── V3：关注/粉丝列表页（/u/<vblogId>/follow、/u/<vblogId>/follower） ──
 *
 * D24（vblog_id）：路由标识 = vblog_id（不透明串）；显示名仍 username。
 * 登录守卫——未登录 → 「登录后可见」提示卡（页面级；proxy.ts 守卫随 U3 余量）。
 * 列表 = getFollowList（owner 关注的人）/ getFollowerList（owner 的粉丝）；
 * 游标 = id < cursor（id DESC，Q2）；「加载更多」= FollowListClient（client）。
 *
 * 注：列表页的「我」= owner（/u/<owner>/follow = owner 关注的人），
 * 非 viewer（D15：follow/follower 列表公开可读，不强制登录）。
 *
 * App Shell（R4/D19，同 /weibo）：壳静态；Nav / 内容槽各走 Suspense 流式。
 */

export const metadata = { title: "关注 / 粉丝 · 微博" };

/** owner（user_info：id + username；vblogId → 行；无 → null）。
 *  title 显示 username（D24：路由 = vblog_id，显示名仍 username）。 */
async function getOwner(vblogId: string): Promise<{ id: number; username: string } | null> {
  const rows = await db
    .select({ id: userInfo.id, username: userInfo.username })
    .from(userInfo)
    .where(eq(userInfo.vblogId, vblogId))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * 内容槽：params 在此消费（Suspense 内 → 壳可预渲染；同 /weibo/[id]）；
 * kind（follow/follower）→ getFollowList/getFollowerList；
 * owner = /u/<vblogId> 的 user_info 行（RSC 取，下发 client）。
 */
async function ContentSlot({
  params,
}: {
  params: Promise<{ vblogId: string; kind: string }>;
}) {
  const { vblogId, kind: rawKind } = await params;
  const kind: FollowListKind = rawKind === "follower" ? "follower" : "follow";
  const title = kind === "follow" ? "关注" : "粉丝";

  const owner = await getOwner(vblogId);
  if (owner === null) notFound();
  const ownerRowId = owner.id;

  /* D15 登录守卫（页面级）：关注/粉丝列表含他人信息 → 未登录不取列表，
     渲染「登录后可见」提示卡（信息泄漏防线；proxy.ts 守卫随 U3 余量根治）。 */
  const viewerId = await getSessionUserId();
  if (viewerId === null) {
    return (
      <div className="space-y-3">
        <div className="mb-4 flex items-end justify-between">
          <h1 className="text-h3 font-semibold tracking-wide text-ink">
            {owner.username} 的{title}
          </h1>
          <Link
            href={`/u/${vblogId}`}
            className="text-[11px] uppercase tracking-[0.28em] text-gold-soft/70 transition-colors hover:text-gold-soft"
          >
            ← 主页
          </Link>
        </div>
        <div className="rounded-2xl border border-line bg-surface/70 px-4 py-10 text-center md:px-5">
          <p className="text-sm text-ink-dim">登录后可见</p>
          <p className="mt-1.5 text-xs text-ink-faint">
            {owner.username} 的{title}列表需要登录微博后查看。
          </p>
        </div>
      </div>
    );
  }

  const list =
    kind === "follow"
      ? await getFollowList(ownerRowId, { limit: FEED_PAGE_SIZE })
      : await getFollowerList(ownerRowId, { limit: FEED_PAGE_SIZE });

  return (
    <div className="space-y-3">
      {/* 标题区（同 /u/<vblogId>；shell 不 await params → 移入内容槽） */}
      <div className="mb-4 flex items-end justify-between">
        <h1 className="text-h3 font-semibold tracking-wide text-ink">
          {owner.username} 的{title}
        </h1>
        <Link
          href={`/u/${vblogId}`}
          className="text-[11px] uppercase tracking-[0.28em] text-gold-soft/70 transition-colors hover:text-gold-soft"
        >
          ← 主页
        </Link>
      </div>

      <FollowListClient
        kind={kind}
        ownerUserId={ownerRowId}
        initialUsers={list.users}
        initialNextCursor={list.nextCursor}
      />
    </div>
  );
}

/** 登录态槽（与 weibo/page.tsx WeiboNav 同构） */
async function ListNav() {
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

export default async function FollowListPage({
  params,
}: {
  params: Promise<{ vblogId: string; kind: string }>;
}) {
  return (
    <>
      <Suspense fallback={<Nav user={null} />}>
        <ListNav />
      </Suspense>
      <main className="mx-auto w-full max-w-3xl flex-1 px-3 pb-16 pt-6 md:px-6">
        <Suspense fallback={<ListSkeleton />}>
          <ContentSlot params={params} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}