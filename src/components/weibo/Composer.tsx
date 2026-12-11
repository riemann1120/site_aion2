"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { createPostAction } from "@/app/actions/weibo";
import type { CreatePostResult, FeedPost } from "@/lib/weibo/types";
import type { PostVisibility } from "@/lib/db/schema";
import {
  POST_MAX_CHARS,
  POST_MAX_IMAGES,
  IMAGE_MAX_BYTES,
} from "@/lib/weibo/constants";
import { GoldDiamond } from "../icons";

/**
 * Composer（V1，"use client"）：发布器。
 *
 * - 文字：textarea，≤POST_MAX_CHARS（实时计数；超限禁用提交）
 * - 图片：FileReader → dataURL（≤POST_MAX_IMAGES；MIME/size 预检，服务端兜底）
 * - 提交：FormData(content, images×N) → createPostAction（use server）
 * - 规则 6：console [weibo] payload/result
 * - 成功 → 清空 + onCreated（V2.5c：上抛完整 FeedPost → WeiboBoard 插 feed 顶部，
 *   免整页 refresh；updateTag 同响应重渲染兜底）。
 */
export function Composer({ onCreated }: { onCreated?: (p: FeedPost) => void }) {
  const [content, setContent] = useState("");
  const [images, setImages] = useState<string[]>([]); // dataURL
  const [visibility, setVisibility] = useState<PostVisibility>("public");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CreatePostResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const over = content.length > POST_MAX_CHARS;
  const canSubmit =
    !busy && content.trim().length > 0 && !over && images.length <= POST_MAX_IMAGES;

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (fileRef.current) fileRef.current.value = "";
    const room = POST_MAX_IMAGES - images.length;
    const take = files.slice(0, room);
    for (const f of take) {
      if (f.size > IMAGE_MAX_BYTES) continue; // 服务端兜底；本地先滤省带宽
      const reader = new FileReader();
      reader.onload = () => {
        const url = String(reader.result ?? "");
        if (url.startsWith("data:")) {
          setImages((prev) => (prev.length >= POST_MAX_IMAGES ? prev : [...prev, url]));
        }
      };
      reader.readAsDataURL(f);
    }
  }

  function removeImage(i: number) {
    setImages((prev) => prev.filter((_, j) => j !== i));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setResult(null);

    const fd = new FormData();
    fd.set("content", content);
    fd.set("visibility", visibility);
    for (const img of images) fd.append("images", img);

    console.log("[weibo] payload:", {
      chars: content.length,
      images: images.length,
      visibility,
    });
    const res = await createPostAction(fd);
    console.log("[weibo] result:", res);
    setResult(res);

    if (res.ok) {
      setContent("");
      setImages([]);
      /* V2.5c：乐观插入——action 已返回完整原创行 → 上抛 WeiboBoard 插 feed 顶部，
         即时可见（免整页 refresh；同转发 onReposted 根因）。 */
      if (onCreated && res.post) onCreated(res.post);
    }
    setBusy(false);
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border border-line bg-surface/70 px-4 py-3.5 md:px-5 md:py-4"
    >
      <div className="flex items-start gap-2.5">
        <GoldDiamond className="mt-1.5 h-2 w-2 shrink-0" />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="有什么新鲜事？"
          rows={3}
          maxLength={POST_MAX_CHARS + 20} /* 留缓冲，超限红字提示 */
          className="min-h-[72px] w-full resize-y rounded-lg border border-line bg-surface-2/70 px-3 py-2 text-sm text-ink placeholder:text-ink-faint transition-colors focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40"
        />
      </div>

      {/* 配图缩略 */}
      {images.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2 pl-[22px]">
          {images.map((src, i) => (
            <span key={i} className="relative h-16 w-16 overflow-hidden rounded-lg border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => removeImage(i)}
                aria-label="移除图片"
                className="absolute right-0.5 top-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-abyss/80 text-[10px] text-ink-dim transition-colors hover:text-ember"
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      )}

      {/* 底栏：图片选择 + 计数 + 提交 */}
      <div className="mt-2.5 flex items-center justify-between gap-3 pl-[22px]">
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            hidden
            onChange={onPick}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={images.length >= POST_MAX_IMAGES || busy}
            className="rounded-full border border-line px-3 py-1.5 text-xs text-ink-dim transition-colors hover:border-gold/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            图片 {images.length}/{POST_MAX_IMAGES}
          </button>
          {/* 可见性开关（默认 public；private = 仅自己） */}
          <button
            type="button"
            onClick={() =>
              setVisibility((v) => (v === "public" ? "private" : "public"))
            }
            title="切换可见性"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${
              visibility === "public"
                ? "border-line text-ink-dim hover:border-gold/40 hover:text-ink"
                : "border-gold/50 bg-gold/10 text-gold-soft"
            }`}
          >
            <IconGlobe
              className="h-3.5 w-3.5"
              aria-hidden={visibility === "public"}
            />
            <IconLock className="h-3.5 w-3.5" aria-hidden={visibility === "private"} />
            {visibility === "public" ? "公开" : "仅自己"}
          </button>
          {result && !result.ok && (
            <span className="text-xs text-ember">{result.message}</span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`text-[11px] tabular-nums ${over ? "text-ember" : "text-ink-faint"}`}
          >
            {content.length}/{POST_MAX_CHARS}
          </span>
          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-full bg-gold px-5 py-1.5 text-xs font-semibold text-abyss transition-all hover:bg-gold-soft hover:shadow-[0_0_18px_rgba(217,169,63,0.35)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-gold disabled:hover:shadow-none"
          >
            {busy ? "发布中…" : "发布"}
          </button>
        </div>
      </div>
    </form>
  );
}

/* 可见性小图标（内联，24 viewBox，stroke 1.5，与底栏图标同族） */
function IconGlobe({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9s1.3-6.4 3.8-9Z" />
    </svg>
  );
}
function IconLock({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
