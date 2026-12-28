"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { saveNewsAction, submitNewsAction } from "@/app/actions/admin-events";
import { NEWS_CATEGORIES } from "@/lib/events/constants";
import type { NewsFormValues } from "@/lib/events/admin-dal";
import {
  Card,
  Pill,
  StatusPill,
  btnCls,
  btnGoldCls,
  hintCls,
  inputCls,
  labelCls,
  textareaCls,
} from "./AdminUi";
import { ImageUploadField } from "./ImageUploadField";

function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className={labelCls}>{label}</label>
      {children}
      {hint && <p className={hintCls}>{hint}</p>}
    </div>
  );
}

export function NewsForm({
  initial,
  mode,
  status,
  source = "row",
  revisionStatus = null,
  reviewNote = "",
  canEdit,
}: {
  initial: NewsFormValues;
  mode: "new" | "edit";
  status?: string;
  source?: "row" | "revision";
  revisionStatus?: string | null;
  reviewNote?: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [v, setV] = useState<NewsFormValues>(initial);
  const [busy, setBusy] = useState<"save" | "submit" | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const set = <K extends keyof NewsFormValues>(key: K, value: NewsFormValues[K]) => {
    setV((prev) => ({ ...prev, [key]: value }));
  };

  const isLive = status === "published" || status === "archived";
  const submitAfterSave = mode === "new" || status === "draft" || status === "rejected";

  const notice = (() => {
    if (source === "revision" && revisionStatus === "pending") {
      return "该新闻已上线，修改稿正在审核中；保存将更新待审修改稿，线上保持当前版本，审核通过后替换。";
    }
    if (source === "revision" && revisionStatus === "rejected") {
      return `修改稿被驳回：${reviewNote || "（无理由）"}。修改后保存将重新进入审核队列，线上保持当前版本。`;
    }
    if (status === "pending") return "内容待审核中；保存将同步更新待审核内容。撤回后回到草稿。";
    if (status === "rejected") {
      return `审核被驳回：${reviewNote || "（无理由）"}。修改后可重新提交审核。`;
    }
    if (status === "archived") return "内容已下线；保存修改将提交审核，审核通过后重新上线。";
    if (status === "published") {
      return "该新闻已上线；保存将生成待审修改稿并提交审核，线上保持旧版本，审核通过后替换。";
    }
    return "";
  })();

  const save = async (andSubmit: boolean) => {
    if (!canEdit) return;
    setError("");
    setMessage("");
    setBusy(andSubmit ? "submit" : "save");
    try {
      const res = await saveNewsAction(v);
      if (!res.ok) {
        setError(res.error ?? "保存失败");
        return;
      }
      const id = res.id ?? v.id;
      if (andSubmit && submitAfterSave && id) {
        const sub = await submitNewsAction(id);
        if (!sub.ok) {
          setError(sub.error ?? "提交审核失败");
          router.refresh();
          return;
        }
      }
      if (mode === "new" && id) {
        router.replace(`/admin/news/${id}`);
        router.refresh();
        return;
      }
      setMessage(andSubmit ? "已提交审核" : (res.message ?? "已保存"));
      router.refresh();
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-ink-faint">当前状态</span>
            {status ? <StatusPill status={status} /> : <Pill tone="dim">新建（保存后为草稿）</Pill>}
            {source === "revision" && revisionStatus === "pending" && (
              <Pill tone="gold">修改待审</Pill>
            )}
            {source === "revision" && revisionStatus === "rejected" && (
              <Pill tone="ember">修改被驳回</Pill>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {v.id && (
              <Link href={`/admin/preview/news/${v.id}`} target="_blank" className={btnCls}>
                预览上线效果 ↗
              </Link>
            )}
          </div>
        </div>
        {notice && (
          <p className="mt-2.5 rounded-lg border border-line bg-surface-2 px-3 py-2 text-[12.5px] leading-relaxed text-ink-dim">
            {notice}
          </p>
        )}
      </Card>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-ember/35 bg-ember/10 px-3.5 py-2.5 text-[13px] text-ember"
        >
          {error}
        </div>
      )}
      {message && (
        <div
          role="status"
          className="rounded-lg border border-jade/35 bg-jade/10 px-3.5 py-2.5 text-[13px] text-jade"
        >
          {message}
        </div>
      )}

      <Card className="p-4 md:p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="标题 *" className="md:col-span-2">
            <input
              className={inputCls}
              value={v.title}
              maxLength={160}
              onChange={(e) => set("title", e.target.value)}
            />
          </Field>

          <Field label="slug *" hint="小写字母 / 数字 / 连字符，全站唯一">
            <input
              className={inputCls}
              value={v.slug}
              maxLength={120}
              onChange={(e) => set("slug", e.target.value)}
            />
          </Field>

          <Field label="分类 *">
            <select
              className={inputCls}
              value={v.category}
              onChange={(e) => set("category", e.target.value)}
            >
              {NEWS_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="发布时间（北京时间）*">
            <input
              type="datetime-local"
              className={inputCls}
              value={v.publishedAt}
              onChange={(e) => set("publishedAt", e.target.value)}
            />
          </Field>

          <div className="flex items-end pb-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-ink">
              <input
                type="checkbox"
                checked={v.isPinned}
                onChange={(e) => set("isPinned", e.target.checked)}
                className="h-4 w-4 accent-[var(--c-gold)]"
              />
              置顶（新闻区顶部横向大卡）
            </label>
          </div>

          <Field label="摘要 excerpt *" className="md:col-span-2">
            <textarea
              className={textareaCls}
              rows={3}
              maxLength={400}
              value={v.excerpt}
              onChange={(e) => set("excerpt", e.target.value)}
              placeholder="列表与置顶卡展示的导语"
            />
          </Field>

          <Field label="正文 content *" className="md:col-span-2" hint="纯文本，段落之间空一行（\n\n）">
            <textarea
              className={textareaCls}
              rows={10}
              maxLength={40000}
              value={v.content}
              onChange={(e) => set("content", e.target.value)}
            />
          </Field>

          <ImageUploadField
            value={v.coverImage}
            onChange={(url) => set("coverImage", url)}
            canUpload={canEdit}
          />

          <Field label="封面 alt 文本 *">
            <input
              className={inputCls}
              value={v.coverAlt}
              onChange={(e) => set("coverAlt", e.target.value)}
            />
          </Field>

          <Field label="来源 *" hint="如：官方公告 / 官网">
            <input
              className={inputCls}
              value={v.source}
              maxLength={64}
              onChange={(e) => set("source", e.target.value)}
            />
          </Field>

          <Field label="来源链接" hint="留空则无外链；http(s):// 开头">
            <input
              className={inputCls}
              value={v.sourceUrl}
              onChange={(e) => set("sourceUrl", e.target.value)}
            />
          </Field>
        </div>

        {canEdit && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            {(!isLive || submitAfterSave) && (
              <button
                type="button"
                className={btnGoldCls}
                disabled={busy !== null}
                onClick={() => save(true)}
              >
                {busy === "submit" ? "提交中…" : isLive ? "保存并重新提交审核" : "保存并提交审核"}
              </button>
            )}
            {isLive && !submitAfterSave && (
              <button
                type="button"
                className={btnGoldCls}
                disabled={busy !== null}
                onClick={() => save(false)}
              >
                {busy === "save" ? "保存中…" : "保存并提交审核"}
              </button>
            )}
            {!isLive && (
              <button
                type="button"
                className={btnCls}
                disabled={busy !== null}
                onClick={() => save(false)}
              >
                {busy === "save" ? "保存中…" : "仅保存草稿"}
              </button>
            )}
            <span className="text-[12px] text-ink-faint">
              {isLive
                ? "已上线内容的修改不会直接生效：保存后进入审核中心，由其他审核人通过后替换线上内容。"
                : "提交后进入审核中心，审核通过后才会出现在 /events 公开页。"}
            </span>
          </div>
        )}
      </Card>
    </div>
  );
}
