"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  archiveContentAction,
  deleteDraftAction,
  publishDirectAction,
  submitActivityAction,
  submitNewsAction,
  withdrawActivityAction,
  withdrawNewsAction,
  type AdminActionResult,
} from "@/app/actions/admin-events";
import { btnSmCls } from "./AdminUi";

/**
 * 列表行内操作（提交审核 / 撤回 / 直接上线 / 下线 / 删除草稿）。
 * 按钮是否出现由调用方按权限计算；写层权威校验仍在 Server Action 的 requirePermission。
 */

export function ContentRowActions({
  kind,
  id,
  status,
  canEdit,
  canPublish,
}: {
  kind: "activity" | "news";
  id: number;
  status: string;
  canEdit: boolean;
  canPublish: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (
    key: string,
    fn: () => Promise<AdminActionResult>,
    confirmText?: string,
  ) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(key);
    try {
      const res = await fn();
      if (!res.ok) {
        window.alert(res.error ?? "操作失败");
        return;
      }
      router.refresh();
    } catch {
      window.alert("网络异常，请稍后重试");
    } finally {
      setBusy(null);
    }
  };

  const submit = () =>
    run("submit", () => (kind === "activity" ? submitActivityAction(id) : submitNewsAction(id)));
  const withdraw = () =>
    run("withdraw", () => (kind === "activity" ? withdrawActivityAction(id) : withdrawNewsAction(id)));
  const publish = () =>
    run(
      "publish",
      () => publishDirectAction(kind, id),
      "直接上线会跳过审核并立即出现在公开页（仅超管紧急通道），确认继续？",
    );
  const archive = () =>
    run("archive", () => archiveContentAction(kind, id), "下线后公开页将不再展示该内容，确认下线？");
  const remove = () =>
    run("delete", () => deleteDraftAction(kind, id), "删除后不可恢复（含其审核记录），确认删除草稿？");

  const canSubmit = status === "draft" || status === "rejected";
  const canWithdraw = status === "pending";
  const canArchive = status === "published";
  const canDelete = status === "draft" || status === "rejected";
  const canDirectPublish = status !== "published";

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {canSubmit && canEdit && (
        <button type="button" className={btnSmCls} disabled={busy !== null} onClick={submit}>
          {busy === "submit" ? "提交中…" : "提交审核"}
        </button>
      )}
      {canWithdraw && canEdit && (
        <button type="button" className={btnSmCls} disabled={busy !== null} onClick={withdraw}>
          {busy === "withdraw" ? "撤回中…" : "撤回"}
        </button>
      )}
      {canDirectPublish && canPublish && (
        <button type="button" className={btnSmCls} disabled={busy !== null} onClick={publish}>
          {busy === "publish" ? "上线中…" : status === "archived" ? "恢复上线" : "直接上线"}
        </button>
      )}
      {canArchive && canPublish && (
        <button
          type="button"
          className={`${btnSmCls} hover:border-ember/50 hover:text-ember`}
          disabled={busy !== null}
          onClick={archive}
        >
          {busy === "archive" ? "下线中…" : "下线"}
        </button>
      )}
      {canDelete && canPublish && (
        <button
          type="button"
          className={`${btnSmCls} hover:border-ember/50 hover:text-ember`}
          disabled={busy !== null}
          onClick={remove}
        >
          {busy === "delete" ? "删除中…" : "删除"}
        </button>
      )}
    </div>
  );
}
