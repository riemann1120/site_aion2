/**
 * 后台菜单配置（服务端按权限过滤后下发给 AdminShell）— admin_system.md §三。
 */

import type { AdminPermission } from "./permissions";
import type { AdminContext } from "./auth";
import { hasPermission } from "./auth";

export type AdminMenuIcon =
  | "events"
  | "news"
  | "media"
  | "review"
  | "admins"
  | "groups"
  | "audit";

export interface AdminMenuItem {
  href: string;
  label: string;
  permission: AdminPermission;
  icon: AdminMenuIcon;
  /** 待办角标：reviews = 待审核条数 */
  badge?: "reviews";
}

export interface AdminMenuGroup {
  title: string;
  items: AdminMenuItem[];
}

export const ADMIN_MENU: AdminMenuGroup[] = [
  {
    title: "内容",
    items: [
      { href: "/admin/events", label: "活动管理", permission: "events.view", icon: "events" },
      { href: "/admin/news", label: "新闻管理", permission: "events.view", icon: "news" },
      { href: "/admin/media", label: "图片库", permission: "events.view", icon: "media" },
    ],
  },
  {
    title: "审核",
    items: [
      {
        href: "/admin/reviews",
        label: "审核中心",
        permission: "events.review",
        icon: "review",
        badge: "reviews",
      },
    ],
  },
  {
    title: "系统",
    items: [
      { href: "/admin/system/admins", label: "管理员", permission: "system.admins", icon: "admins" },
      { href: "/admin/system/groups", label: "用户组与权限", permission: "system.groups", icon: "groups" },
      { href: "/admin/audit", label: "审计日志", permission: "system.audit", icon: "audit" },
    ],
  },
];

/** 按权限过滤后的菜单（空组剔除） */
export function visibleMenu(ctx: AdminContext): AdminMenuGroup[] {
  return ADMIN_MENU.map((g) => ({
    title: g.title,
    items: g.items.filter((i) => hasPermission(ctx, i.permission)),
  })).filter((g) => g.items.length > 0);
}

/** 后台落地页：第一个有权限的菜单项 */
export function adminLandingHref(ctx: AdminContext): string {
  for (const g of visibleMenu(ctx)) {
    for (const i of g.items) return i.href;
  }
  return "/admin/forbidden";
}
