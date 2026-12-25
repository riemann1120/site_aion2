"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createCommentAction } from "@/app/actions/weibo";
import { COMMENT_MAX_CHARS, FLOOR_PAGE_SIZE } from "@/lib/weibo/constants";

/**
 * ReplyEditor（"use client"）：主题底部回复框。
 * 提交成功 → router.push 到新楼层所在页（?page=ceil(floor/20)#floor-N）并 refresh。
 */
export function ReplyEditor({
  postId,
  currentPage,
  locked = false,
}: {
  postId: number;
  currentPage: number;
  locked?: boolean;
}) {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const text = content.trim();
    if (!text || busy || locked) return;
    setBusy(true);
    setErr(null);

    const fd = new FormData();
    fd.set("postId", String(postId));
    fd.set("content", text);

    const res = await createCommentAction(fd);
    if (res.ok) {
      setContent("");
      const targetPage = Math.max(1, Math.ceil(res.floor / FLOOR_PAGE_SIZE));
      if (targetPage === currentPage) {
        router.refresh();
        document
          .getElementById(`floor-${res.floor}`)
          ?.scrollIntoView({ behavior: "smooth" });
      } else {
        router.push(`/forum/${postId}?page=${targetPage}#floor-${res.floor}`);
        router.refresh();
      }
      setBusy(false);
      return;
    }
    setErr(res.message);
    setBusy(false);
  }

  if (locked) {
    return (
      <div className="rounded-xl border border-line bg-surface/70 px-5 py-6 text-center text-sm text-ink-dim">
        主题已锁定，暂不可回复
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-xl border border-line bg-surface/70 px-4 py-4 md:px-5"
    >
      <label htmlFor="reply-content" className="sr-only">
        回复内容
      </label>
      <textarea
        id="reply-content"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={`回复本主题（≤${COMMENT_MAX_CHARS} 字）`}
        rows={4}
        maxLength={COMMENT_MAX_CHARS + 20}
        className="w-full resize-y rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40"
      />
      <div className="mt-2.5 flex items-center justify-between gap-3">
        {err ? (
          <span className="text-xs text-ember">{err}</span>
        ) : (
          <span className="font-mono text-[11px] tabular-nums text-ink-faint">
            {content.length}/{COMMENT_MAX_CHARS}
          </span>
        )}
        <button
          type="submit"
          disabled={busy || !content.trim()}
          className="rounded-full bg-gold px-5 py-1.5 text-xs font-semibold text-on-gold transition-colors hover:bg-gold-soft disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-gold"
        >
          {busy ? "提交中…" : "发表回复"}
        </button>
      </div>
    </form>
  );
}
