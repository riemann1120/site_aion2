"use client";

import { useState } from "react";
import { deletePostAction } from "@/app/actions/weibo";
import { Icon } from "@/components/icons";

/**
 * DeleteButton（"use client"，V4 F11/D13）：PostCard 头部的「删除」钮（仅作者可见）。
 *
 * - 两段式确认：「删除」→「确认删除？」（再点执行；点别处/再次切回收起）。
 *   window.confirm 会打断焦点流且样式失控 → 内联确认态更贴站内语言。
 * - deletePostAction（软删，幂等）→ res.deleted = true 时上抛 onDeleted(postId)
 *   （FeedList/SearchClient 从本地列表移除，免整页 refresh；根因同 V2.5c：
 *   posts 在本地 state，updateTag/router.refresh() 不回填）。
 * - error "auth"（理论不达，按钮随 viewerId 渲染）/ "not-author"（兜底）→ 提示。
 * - busy 态禁用防双击（重复删幂等，但双请求无意义）。
 */
export function DeleteButton({
  postId,
  onDeleted,
}: {
  postId: number;
  /** 删除成功（真删）→ 上层从本地列表移除该行。 */
  onDeleted: (postId: number) => void;
}) {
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
        onDeleted(postId);
        return; // 行已移除，确认态随组件卸载
      }
      setErr(res.ok ? null : res.error === "auth" ? "请先登录" : "删除失败");
      if (res.ok && !res.deleted) onDeleted(postId); // 已删（幂等）→ 同样移除
    } catch {
      setErr("网络异常，请重试");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <span className="ml-auto flex shrink-0 items-center gap-1.5">
      {err && <span className="text-[10px] text-ember">{err}</span>}
      <button
        type="button"
        onClick={() => (confirming ? run() : setConfirming(true))}
        onBlur={() => setConfirming(false)}
        disabled={busy}
        title="删除这条微博"
        aria-label={confirming ? "确认删除这条微博" : "删除这条微博"}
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