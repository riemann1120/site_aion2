"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SessionUser } from "@/lib/db/schema";

/**
 * 全局登录态 Context（U4）。
 * 服务端 UserProvider 写入；客户端 Nav / 其他组件用 useUser() 读取。
 * 默认 null（Provider 外 / 未登录）。
 *
 * ⚠️ Provider 必须是 Client Component：Server Component 里
 * `<UserContext.Provider>` 不成立（registerClientReference 只代理组件本身，
 * `.Provider` 为 undefined → "Element type is invalid ... SessionSlot"）。
 */
export const UserContext = createContext<SessionUser | null>(null);

export function useUser(): SessionUser | null {
  return useContext(UserContext);
}

/** 客户端 Provider 边界（Server → Client：user 经 props 传入）。 */
export function UserContextProvider({
  user,
  children,
}: {
  user: SessionUser | null;
  children: ReactNode;
}) {
  return <UserContext.Provider value={user}>{children}</UserContext.Provider>;
}
