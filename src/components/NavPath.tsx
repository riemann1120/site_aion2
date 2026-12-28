"use client";

import { useEffect } from "react";

/**
 * 通知 Nav 高亮当前入口（/events、/forum 等）。
 *
 * 为什么不直接在 Nav 里用 usePathname：
 * Nav 位于 root layout 的 Suspense 槽内，Next 16 cacheComponents 下在 layout 级
 * 客户端组件调用 URL hook 会让 /_not-found 预渲染报 CLIENT_HOOK_DYNAMIC
 * （见 user_system.md U3/U4 发现 #3）。改为页面挂载时派发自定义事件（与
 * `aion2:open-login` 同一套路），Nav 监听后设置 active 态；卸载时清空。
 */
export function NavPath({ path }: { path: string }) {
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("aion2:nav-active", { detail: { path } }),
    );
    return () => {
      window.dispatchEvent(
        new CustomEvent("aion2:nav-active", { detail: { path: null } }),
      );
    };
  }, [path]);
  return null;
}
