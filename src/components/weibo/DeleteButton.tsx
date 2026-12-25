"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deletePostAction } from "@/app/actions/weibo";
import { Icon } from "@/components/icons";

/**
 * DeleteButton（"use client"）：主题作者的「删除」钮（两段式确认）。
 * - 传 onDeleted：成功后回调（列表页从本地 state 移除）。
 * - 不传 onDeleted：成功后跳回 /forum（详情页）。
 */
export function DeleteButton({
  postId,
  onDeleted,
}: {
  postId: number;
  /** 删除成功 → 上层从本地列表移除；缺省 → router.push("/forum") */
  onDeleted?: (postId: number) => void;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function run() {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await deletePostAction(postId);
      if (res.ok && res.deleted) {
        if (onDeleted) {
          onDeleted(postId);
          return;
        }
        router.push("/forum");
        router.refresh();
        return;
      }
      setErr(res.ok ? null : res.error === "auth" ? "请先登录" : "删除失败");
      if (res.ok && !res.deleted) {
        if (onDeleted) onDeleted(postId);
        else {
          router.push("/forum");
          router.refresh();
        }
      }
    } catch {
      setErr("网络异常，请重试");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      {err && <span className="text-[10px] text-ember">{err}</span>}
      <button
        type="button"
        onClick={() => (confirming ? run() : setConfirming(true))}
        onBlur={() => setConfirming(false)}
        disabled={busy}
        title="删除这条主题"
        aria-label={confirming ? "确认删除这条主题" : "删除这条主题"}
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          confirming
            ? "bg-ember/15 text-ember hover:bg-ember/25"
            : "text-ink-faint hover:bg-surface-2 hover:text-ember"
        }`}
      >
        <Icon name="trash" className="h-3 w-3" />
        {confirming ? "确认删除？" : "删除"}
      </button>
    </span>
  );
}
