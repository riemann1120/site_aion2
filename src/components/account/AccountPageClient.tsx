"use client";

import { useRouter } from "next/navigation";
import type { SessionUser } from "@/lib/db/schema";
import { AccountClient } from "./AccountClient";

/**
 * /account 直达 fallback：弹出层常开，关闭 → 回微博。
 * （Nav 用户菜单直接挂 AccountClient；本页仅为深链兜底。）
 */
export function AccountPageClient({ user }: { user: SessionUser }) {
  const router = useRouter();
  return (
    <AccountClient
      user={user}
      open
      onClose={() => router.push("/weibo")}
    />
  );
}