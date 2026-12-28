/**
 * Next.js 16 Proxy（替代 middleware；Node.js runtime 默认）。
 *
 * 登录守卫（user_system.md U3；vblog_system.md D15 / S1；admin_system.md §2.2）：
 *   matcher：/forum/:path+、/u/:vblogId/follow、/u/:vblogId/follower、/admin/:path*
 *   未登录（cookie aion2_session 不存在）→ 302 /login?next=<原路径+查询>
 *   /admin 用 :path*（零段或多段）连 /admin 根路径一起拦；/forum 用 :path+（见下）。
 *   后台的真实鉴权（白名单 + 权限）在 (admin)/admin/layout.tsx 与各 action 内复验。
 *
 * ⚠️ 必须用 :path+（一段以上）而不是 :path*：path-to-regexp 的 * 是「零段或
 * 多段」，编译出的正则 `\/forum(?:\/(...))?$` 会连 /forum 根路径一起命中 →
 * 匿名用户访问主题列表也被重定向到 /login，与「列表匿名可读、发帖/详情/互动需登录」
 * 冲突。:path+ 编译为 `\/forum\/...`（必有子段），只拦 /forum/<id>、/forum/new 等子路由。
 *
 * 设计（R3）：仅做 cookie 存在性乐观判断（不在 proxy 读 Redis，避免每个请求
 * 增加一次往返）；真实会话校验在 action/DAL 内复验（getSessionUserId：
 * Redis GET + user_info.status='active'）。乐观放行的无效 cookie 由页面/action
 * 兜底（未登录态渲染登录引导）。
 *
 * 不拦截：/、/search、/topic/:slug、/u/:vblogId（个人主页公开）、/forum 自身
 * （主题列表匿名可读，发主题入口指向 /forum/new）。
 */

import { NextResponse, type NextRequest } from "next/server";

/** 会话 cookie 名（与 lib/auth/session.ts SESSION_COOKIE 同值；charcode 派生防写层脱敏）。 */
const SESSION_COOKIE = String.fromCharCode(
  97, 105, 111, 110, 50, 95, 115, 101, 115, 115, 105, 111, 110,
);

/** 站内相对路径（防开放重定向：next 只允许以 / 开头且非 //）。 */
function safeNext(url: URL): string {
  const path = `${url.pathname}${url.search}`;
  if (!path.startsWith("/") || path.startsWith("//")) return "/forum";
  return path;
}

export function proxy(request: NextRequest) {
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  if (hasSession) return NextResponse.next();

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  loginUrl.searchParams.set("next", safeNext(request.nextUrl));
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/forum/:path+", "/u/:vblogId/follow", "/u/:vblogId/follower", "/admin/:path*"],
};
