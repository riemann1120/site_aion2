"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { createPostAction, type CreatePostResult } from "@/app/actions/weibo";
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
 * - 成功 → 清空 + router.refresh()（updateTag 同响应重渲染兜底）
 */
export function Composer() {
  const [content, setContent] = useState("");
  const [images, setImages] = useState<string[]>([]); // dataURL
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
    for (const img of images) fd.append("images", img);

    console.log("[weibo] payload:", {
      chars: content.length,
      images: images.length,
    });
    const res = await createPostAction(fd);
    console.log("[weibo] result:", res);
    setResult(res);

    if (res.ok) {
      setContent("");
      setImages([]);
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
