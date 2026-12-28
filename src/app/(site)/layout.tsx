import type { ReactNode } from "react";
import { UserProvider } from "@/components/UserProvider";

/**
 * 公开站布局（(site) 路由组）：UserProvider（会话槽 + 公开站 Nav）包住全部公开页面。
 * 后台 (admin) 路由组不经过此布局，因此不带公开站 Nav/Footer（admin_system.md §2.1）。
 */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return <UserProvider>{children}</UserProvider>;
}
