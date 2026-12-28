"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { reviewRevisionAction } from "@/app/actions/admin-events";
import { btnCls, btnGoldCls, textareaCls } from "./AdminUi";

/**
 * 审核操作条（审核中心与预览页共用）：通过 / 驳回（驳回必填理由）。
 * 写层权威校验在 reviewRevisionAction（requirePermission("events.review") + 自审限制 + 冲突检测）。
 */
export function ReviewDecisionBar({
  revisionId,
  selfBlocked,
  allowSelf,
  isSelf = false,
  size = "md",
}: {
  revisionId: number;
  /** 自己提交且未放开自审 → 禁用通过/驳回并提示 */
  selfBlocked: boolean;
  /** ADMIN_ALLOW_SELF_REVIEW=1 时给出“自审将记入审计”提示 */
  allowSelf?: boolean;
  /** 当前审核人是否为提交人（仅自审时弹确认框） */
  isSelf?: boolean;
  size?: "md" | "sm";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const btn = size === "sm" ? `${btnCls} h-8 px-3 text-[12.5px]` : btnCls;
  const gold = size === "sm" ? `${btnGoldCls} h-8 px-3 text-[12.5px]` : btnGoldCls;

  const approve = async () => {
    if (selfBlocked) return;
    if (
      isSelf &&
      allowSelf &&
      !window.confirm("你正在审核自己提交的内容（已开启自审开关），该操作将带 [自审] 标记记入审计日志。确认通过？")
    ) {
      return;
    }
    setError("");
    setBusy("approve");
    try {
      const res = await reviewRevisionAction(revisionId, "approve", "");
      if (!res.ok) {
        setError(res.error ?? "操作失败");
        return;
      }
      router.refresh();
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setBusy(null);
    }
  };

  const reject = async () => {
    if (selfBlocked) return;
    if (note.trim().length < 2) {
      setError("驳回必须填写理由（至少 2 个字）");
      return;
    }
    setError("");
    setBusy("reject");
    try {
      const res = await reviewRevisionAction(revisionId, "reject", note);
      if (!res.ok) {
        setError(res.error ?? "操作失败");
        return;
      }
      setRejecting(false);
      setNote("");
      router.refresh();
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {selfBlocked && (
          <span className="text-[12px] text-ink-faint">自己提交的内容需由其他审核人处理</span>
        )}
        <button
          type="button"
          className={btn}
          disabled={selfBlocked || busy !== null}
          onClick={() => {
            setError("");
            setRejecting(true);
          }}
        >
          驳回…
        </button>
        <button
          type="button"
          className={gold}
          disabled={selfBlocked || busy !== null}
          onClick={approve}
        >
          {busy === "approve" ? "通过中…" : "通过并上线"}
        </button>
      </div>
      {error && !rejecting && (
        <p role="alert" className="mt-2 text-[12.5px] text-ember">
          {error}
        </p>
      )}

      {rejecting && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="驳回理由"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--c-scrim)] px-4"
        >
          <div className="w-full max-w-md rounded-xl border border-line bg-surface p-5 shadow-xl">
            <h3 className="text-[15px] font-semibold text-ink">驳回该审核单</h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-dim">
              驳回理由会展示给提交人；驳回后内容保持原状态（新建内容变为「已驳回」，已上线内容线上不变）。
            </p>
            <textarea
              autoFocus
              className={`${textareaCls} mt-3`}
              rows={4}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="请填写驳回理由（至少 2 个字）"
            />
            {error && (
              <p role="alert" className="mt-2 text-[12.5px] text-ember">
                {error}
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                className={btn}
                disabled={busy !== null}
                onClick={() => {
                  setRejecting(false);
                  setError("");
                }}
              >
                取消
              </button>
              <button
                type="button"
                className={gold}
                disabled={busy !== null}
                onClick={reject}
              >
                {busy === "reject" ? "提交中…" : "确认驳回"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
