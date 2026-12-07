"use client";

import { useEffect, useRef, useState } from "react";

/**
 * SmartImage（P2 骨架屏）：图片加载前显示 shimmer 占位，载入后淡入。
 * - 无 JS：html 无 .js 类 → 占位隐藏、图片直接可见（见 globals.css .skel 规则）
 * - prefers-reduced-motion：shimmer 停止，占位变静态底色
 * - wrapperClassName 由调用方完整指定（含定位类）：relative / absolute inset-0 / 尺寸等
 * - 注意：wrapper 必须是定位元素（relative 或 absolute），.skel 才能 inset-0
 */
export function SmartImage({
  src,
  alt,
  wrapperClassName = "relative",
  imgClassName = "",
  priority = false,
  width,
  height,
}: {
  src: string;
  alt: string;
  wrapperClassName?: string;
  imgClassName?: string;
  priority?: boolean;
  width?: number;
  height?: number;
}) {
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  // 命中缓存时 onLoad 可能早于 hydration 触发，补一次 complete 检查
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, []);

  return (
    <span className={`block ${wrapperClassName}`}>
      {!loaded && <span aria-hidden className="skel" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={`skel-img relative block ${loaded ? "skel-loaded" : ""} ${imgClassName}`}
      />
    </span>
  );
}
