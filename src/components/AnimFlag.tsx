"use client";

import { useEffect } from "react";

/**
 * 滚动显现系统的 JS 标记（无 JS 兜底）。渲染为 null，只负责在
 * hydration 完成后给 <html> 加 .js 类（样式见 globals.css 的 [data-reveal]）。
 *
 * 为什么不用 <head> 内联脚本加标记：App Router 中 <html> 是 React 托管节点，
 * hydration 之前由脚本加上的任何属性（class 或 data-*）都会触发
 * "A tree hydrated but some attributes ... didn't match" 警告（实测 diff 直指
 * <html> 的 data-anim）。hydration 之后的 DOM 改动不走 hydration 对比，安全。
 * JS 被禁用时 html 没有 .js 类 → [data-reveal] 不受隐藏规则影响，内容直接可见。
 */
export function AnimFlag() {
  useEffect(() => {
    document.documentElement.classList.add("js");
  }, []);
  return null;
}
