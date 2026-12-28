"use client";

/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  listEventImagesAction,
  uploadEventImageAction,
} from "@/app/actions/admin-upload";
import type { EventImageItem } from "@/lib/admin/upload";
import { Card, EmptyState, btnCls, btnSmCls } from "./AdminUi";

/** 图片库页（/admin/media）：上传 + 浏览 + 复制 URL — admin_system.md §6.1 / P3。 */
export function MediaLibrary({ canUpload }: { canUpload: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<EventImageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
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
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    listEventImagesAction()
      .then((res) => {
        if (!alive) return;
        if (res.ok) setItems(res.items ?? []);
        else setError(res.error ?? "读取图片库失败");
      })
      .catch(() => {
        if (alive) setError("网络异常，请稍后重试");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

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
      setMessage(`上传成功：${res.url}（${res.width}×${res.height}）`);
      await reload();
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      setTimeout(() => setCopied((cur) => (cur === url ? "" : cur)), 1800);
    } catch {
      setError("复制失败，请手动选中 URL 复制");
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div role="alert" className="rounded-lg border border-ember/35 bg-ember/10 px-3.5 py-2.5 text-[13px] text-ember">
          {error}
        </div>
      )}
      {message && (
        <div role="status" className="break-all rounded-lg border border-jade/35 bg-jade/10 px-3.5 py-2.5 text-[13px] text-jade">
          {message}
        </div>
      )}

      {canUpload && (
        <Card className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-[13px] font-medium text-ink">上传新图片</div>
            <p className="mt-0.5 text-[12px] text-ink-faint">
              JPG / PNG / WebP / GIF，≤5MB；自动重编码为 WebP（≤1920px）并生成缩略图，存 <code className="font-mono">public/uploads/events/</code>，nginx 直出即写即生效。
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              className={btnCls}
              onClick={() => fileRef.current?.click()}
              disabled={busy}
            >
              {busy ? "上传中…" : "↑ 选择图片上传"}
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
            <button type="button" className={btnSmCls} onClick={reload} disabled={busy}>
              刷新
            </button>
          </div>
        </Card>
      )}

      <Card>
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <span className="text-[12.5px] font-medium text-ink">已上传图片</span>
          <span className="font-mono text-[12px] text-ink-faint">{items.length}</span>
        </div>
        {loading ? (
          <EmptyState>加载中…</EmptyState>
        ) : items.length === 0 ? (
          <EmptyState>还没有上传过图片。</EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((it) => (
              <div key={it.url} className="overflow-hidden rounded-lg border border-line bg-surface-2">
                  <img src={it.thumbUrl} alt={it.name} className="h-28 w-full object-cover" />
                <div className="space-y-1.5 px-2.5 py-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-mono text-[10.5px] text-ink-dim" title={it.url}>
                      {it.name}
                    </span>
                    <button
                      type="button"
                      className={btnSmCls}
                      onClick={() => copy(it.url)}
                      title="复制 URL"
                    >
                      {copied === it.url ? "已复制" : "复制"}
                    </button>
                  </div>
                  <div className="text-[11px] text-ink-faint">
                    {Math.round(it.bytes / 1024)} KB ·{" "}
                    {new Date(it.modifiedAtMs).toISOString().slice(0, 10)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
