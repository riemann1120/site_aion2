"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createPostAction } from "@/app/actions/weibo";
import { CATEGORIES, POST_MAX_CHARS, POST_MAX_IMAGES, IMAGE_MAX_BYTES, TAG_MAX_COUNT, TITLE_MAX_CHARS } from "@/lib/weibo/constants";

/**
 * ThreadComposer（"use client"）：发主题表单。
 * 标题（必填 2–80）+ 分类（单选 6 个）+ 标签（可选 ≤3）+ 正文（≤2000）+ 配图（≤4）。
 * 成功 → /forum/<id>（ router.push + refresh）。
 */
export function ThreadComposer() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[0].key);
  const [tags, setTags] = useState("");
  const [content, setContent] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const titleOver = title.length > TITLE_MAX_CHARS;
  const contentOver = content.length > POST_MAX_CHARS;
  const canSubmit =
    !busy &&
    title.trim().length >= 2 &&
    !titleOver &&
    content.trim().length > 0 &&
    !contentOver &&
    images.length <= POST_MAX_IMAGES;

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (fileRef.current) fileRef.current.value = "";
    const take = files.slice(0, POST_MAX_IMAGES - images.length);
    for (const f of take) {
      if (f.size > IMAGE_MAX_BYTES) continue;
      const reader = new FileReader();
      reader.onload = () => {
        const url = String(reader.result ?? "");
        if (url.startsWith("data:")) {
          setImages((prev) =>
            prev.length >= POST_MAX_IMAGES ? prev : [...prev, url],
          );
        }
      };
      reader.readAsDataURL(f);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setErr(null);

    const fd = new FormData();
    fd.set("title", title);
    fd.set("category", category);
    fd.set("tags", tags);
    fd.set("content", content);
    for (const img of images) fd.append("images", img);

    const res = await createPostAction(fd);
    if (res.ok) {
      router.push(`/forum/${res.id}`);
      router.refresh();
      return;
    }
    setErr(res.message);
    setBusy(false);
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-xl border border-line bg-surface/70 px-4 py-4 md:px-5 md:py-5"
    >
      <div className="space-y-3.5">
        {/* 分类 + 标题 */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="分类"
            className="shrink-0 rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm text-ink focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40"
          >
            {CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
          <span className="relative min-w-0 flex-1">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="主题标题（2–80 字）"
              maxLength={TITLE_MAX_CHARS + 20}
              className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 pr-16 text-sm text-ink placeholder:text-ink-faint focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40"
            />
            <span
              className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] tabular-nums ${
                titleOver ? "text-ember" : "text-ink-faint"
              }`}
            >
              {title.length}/{TITLE_MAX_CHARS}
            </span>
          </span>
        </div>

        {/* 标签 */}
        <div>
          <label htmlFor="thread-tags" className="sr-only">
            标签
          </label>
          <input
            id="thread-tags"
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder={`标签（空格分隔，最多 ${TAG_MAX_COUNT} 个）`}
            className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40"
          />
        </div>

        {/* 正文 */}
        <div>
          <label htmlFor="thread-content" className="sr-only">
            正文
          </label>
          <textarea
            id="thread-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="写下正文…（支持 @用户名 与 #话题#）"
            rows={8}
            maxLength={POST_MAX_CHARS + 20}
            className="w-full resize-y rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40"
          />
        </div>

        {/* 配图缩略 */}
        {images.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {images.map((src, i) => (
              <span
                key={i}
                className="relative h-16 w-16 overflow-hidden rounded-lg border border-line"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() =>
                    setImages((prev) => prev.filter((_, j) => j !== i))
                  }
                  aria-label="移除图片"
                  className="absolute right-0.5 top-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[var(--c-overlay)] text-[10px] text-ink-dim transition-colors hover:text-ember"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 底栏 */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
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
          {err && <span className="text-xs text-ember">{err}</span>}
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`font-mono text-[11px] tabular-nums ${
              contentOver ? "text-ember" : "text-ink-faint"
            }`}
          >
            {content.length}/{POST_MAX_CHARS}
          </span>
          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-full bg-gold px-5 py-1.5 text-xs font-semibold text-on-gold transition-colors hover:bg-gold-soft disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-gold"
          >
            {busy ? "发布中…" : "发布主题"}
          </button>
        </div>
      </div>
    </form>
  );
}
