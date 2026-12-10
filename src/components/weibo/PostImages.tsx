import type { FeedPostImage } from "@/lib/weibo/types";

/**
 * 配图网格（§6.1：1 图全幅；2 图并排；3–4 图 2×2）。
 * SmartImage 骨架屏（shimmer + 淡入）；S5：URL 属性只认 /uploads/ 前缀。
 */
export function PostImages({ images }: { images: FeedPostImage[] }) {
  if (images.length === 0) return null;

  const grid =
    images.length === 1
      ? "grid-cols-1"
      : images.length === 2
        ? "grid-cols-2"
        : "grid-cols-2";

  return (
    <div className={`mt-3 grid gap-1.5 overflow-hidden rounded-xl border border-line ${grid}`}>
      {images.map((img) => (
        <a
          key={img.url}
          href={img.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`relative block ${images.length === 1 ? "aspect-[4/3]" : "aspect-square"}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={img.thumbUrl ?? img.url}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </a>
      ))}
    </div>
  );
}
