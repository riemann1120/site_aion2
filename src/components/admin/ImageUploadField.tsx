"use client";

/* eslint-disable @next/next/no-img-element */

import { useRef, useState } from "react";
import {
  listEventImagesAction,
  uploadEventImageAction,
} from "@/app/actions/admin-upload";
import type { EventImageItem } from "@/lib/admin/upload";
import {
  btnCls,
  btnSmCls,
  hintCls,
  inputCls,
  labelCls,
} from "./AdminUi";

/**
 * 封面图字段（URL 手填 + 上传 + 图库选择 + 预览）— admin_system.md §6.1 / P3。
 * 上传走 Server Action → public/uploads/events/（nginx /uploads/ 直出，写即生效）。
 */
export function ImageUploadField({
  value,
  onChange,
  label = "封面图 URL *",
  hint = "支持 JPG / PNG / WebP / GIF，≤5MB；上传后自动转 WebP 并存缩略图，也可粘贴站内 /assets/... 路径。",
  canUpload = true,
}: {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  hint?: string;
  canUpload?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<EventImageItem[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);

  const upload = async (file: File) => {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await uploadEventImageAction(fd);
      if (!res.ok || !res.url) {
        setError(res.error ?? "上传失败");
        return;
      }
      onChange(res.url);
      setMessage(
        `已上传 ${res.width}×${res.height}（${Math.round((res.bytes ?? 0) / 1024)}KB）→ ${res.url}`,
      );
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const openLibrary = async () => {
    setOpen(true);
    setError("");
    setLoadingLibrary(true);
    try {
      const res = await listEventImagesAction();
      if (!res.ok) {
        setError(res.error ?? "读取图片库失败");
        return;
      }
      setItems(res.items ?? []);
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setLoadingLibrary(false);
    }
  };

  return (
    <div>
      <label className={labelCls}>{label}</label>
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[200px] flex-1">
          <input
            className={inputCls}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/uploads/events/YYYYMM/********.webp"
          />
        </div>
        {canUpload && (
          <>
            <button
              type="button"
              className={`${btnCls} shrink-0 whitespace-nowrap`}
              disabled={busy}
              onClick={() => fileRef.current?.click()}
            >
              {busy ? "上传中…" : "↑ 上传图片"}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
              }}
            />
          </>
        )}
        <button
          type="button"
          className={`${btnSmCls} h-9 shrink-0 whitespace-nowrap px-3 text-[12.5px]`}
          disabled={loadingLibrary}
          onClick={openLibrary}
        >
          图库…
        </button>
      </div>
      {hint && <p className={hintCls}>{hint}</p>}
      {error && (
        <p role="alert" className="mt-1.5 text-[12px] text-ember">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-1.5 break-all text-[12px] text-jade">
          {message}
        </p>
      )}

      {value && (
        <div className="mt-2.5 flex items-center gap-3">
          <img
            src={value}
            alt="封面预览"
            className="h-20 w-36 shrink-0 rounded-lg border border-line bg-surface-2 object-cover"
          />
          <span className="text-[11.5px] text-ink-faint">封面预览</span>
        </div>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="图片库"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--c-scrim)] px-4"
        >
          <div className="flex max-h-[82vh] w-full max-w-3xl flex-col rounded-xl border border-line bg-surface shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div>
                <h3 className="text-[14px] font-semibold text-ink">图片库 · /uploads/events</h3>
                <p className="mt-0.5 text-[11.5px] text-ink-faint">
                  点击缩略图即可填入当前封面字段（上传即服务，无需重编译）
                </p>
              </div>
              <button type="button" className={btnSmCls} onClick={() => setOpen(false)}>
                关闭
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {loadingLibrary ? (
                <p className="py-10 text-center text-[13px] text-ink-faint">加载中…</p>
              ) : items.length === 0 ? (
                <p className="py-10 text-center text-[13px] text-ink-faint">
                  还没有上传过图片。用「↑ 上传图片」上传第一张封面吧。
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                  {items.map((it) => (
                    <button
                      key={it.url}
                      type="button"
                      onClick={() => {
                        onChange(it.url);
                        setOpen(false);
                      }}
                      className={`overflow-hidden rounded-lg border text-left transition-colors ${
                        value === it.url
                          ? "border-gold bg-gold/8"
                          : "border-line bg-surface-2 hover:border-gold/45"
                      }`}
                      title={it.url}
                    >
                                  <img
                        src={it.thumbUrl}
                        alt={it.name}
                        className="h-24 w-full object-cover"
                      />
                      <div className="truncate px-2 py-1.5 font-mono text-[10.5px] text-ink-dim">
                        {it.name}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
