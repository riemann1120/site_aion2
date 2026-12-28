import type { ReactNode } from "react";

/**
 * 后台通用展示小组件（服务端组件可用的纯展示件）— 令牌走 globals.css 语义变量。
 */

export function PageHead({
  title,
  desc,
  actions,
}: {
  title: string;
  desc?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-[0.01em] text-ink">{title}</h1>
        {desc && <p className="mt-1 max-w-3xl text-[13px] text-ink-dim">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const PILL_TONE: Record<string, string> = {
  jade: "border-jade/30 bg-jade/10 text-jade",
  gold: "border-gold/35 bg-gold/12 text-gold-soft",
  azure: "border-azure/30 bg-azure/10 text-azure",
  ember: "border-ember/30 bg-ember/10 text-ember",
  dim: "border-line bg-ink-dim/10 text-ink-dim",
  faint: "border-line bg-ink-faint/10 text-ink-faint",
};

export function Pill({
  tone = "dim",
  dot = true,
  children,
}: {
  tone?: keyof typeof PILL_TONE;
  dot?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full border px-2 text-[11.5px] font-medium leading-none ${PILL_TONE[tone] ?? PILL_TONE.dim}`}
    >
      {dot && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-90" />}
      {children}
    </span>
  );
}

const STATUS_META: Record<string, { label: string; tone: keyof typeof PILL_TONE }> = {
  draft: { label: "草稿", tone: "dim" },
  pending: { label: "待审核", tone: "gold" },
  rejected: { label: "已驳回", tone: "ember" },
  published: { label: "已上线", tone: "jade" },
  archived: { label: "已下线", tone: "faint" },
};

export function StatusPill({ status }: { status: string }) {
  const m = STATUS_META[status] ?? { label: status, tone: "dim" as const };
  return <Pill tone={m.tone}>{m.label}</Pill>;
}

export function Tag({ children, tone }: { children: ReactNode; tone?: "gold" | "ember" }) {
  const cls =
    tone === "gold"
      ? "border-gold/35 bg-gold/10 text-gold-soft"
      : tone === "ember"
        ? "border-ember/30 bg-ember/8 text-ember"
        : "border-line bg-surface-2 text-ink-dim";
  return (
    <span
      className={`inline-flex h-5 items-center whitespace-nowrap rounded border px-1.5 text-[11px] leading-none ${cls}`}
    >
      {children}
    </span>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-xl border border-line bg-surface ${className}`}>
      {children}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="px-6 py-12 text-center text-[13px] text-ink-faint">{children}</div>
  );
}

/** 页面级 403（后台壳内提示，不跳转避免登录循环） */
export function Forbidden({ need }: { need?: string }) {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-line bg-surface px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-ember/30 bg-ember/10 text-ember">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="5" y="11" width="14" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
      </div>
      <h2 className="text-base font-semibold text-ink">无权限访问该页面</h2>
      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-dim">
        当前账号的后台权限不包含{need ? `「${need}」` : "此功能"}，如需开通请联系超级管理员调整用户组。
      </p>
    </div>
  );
}

/** 后台表单控件样式（输入 / 文本域 / 下拉 / 标签） */
export const inputCls =
  "h-9 w-full rounded-lg border border-line bg-surface-2 px-3 text-[13px] text-ink placeholder:text-ink-faint outline-none transition-colors focus:border-gold/50";
export const textareaCls =
  "w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-[13px] leading-relaxed text-ink placeholder:text-ink-faint outline-none transition-colors focus:border-gold/50";
export const labelCls = "mb-1.5 block text-xs font-medium text-ink-dim";
export const hintCls = "mt-1 text-[11.5px] leading-relaxed text-ink-faint";
export const btnCls =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:border-gold/45 hover:bg-surface-2 disabled:opacity-50";
export const btnGoldCls =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-gold bg-gold px-3.5 text-[13px] font-semibold text-on-gold transition-colors hover:border-gold-soft hover:bg-gold-soft disabled:opacity-50";
export const btnDangerCls =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-ember/35 bg-transparent px-3.5 text-[13px] font-medium text-ember transition-colors hover:border-ember hover:bg-ember/10 disabled:opacity-50";
export const btnSmCls =
  "inline-flex h-7 items-center justify-center gap-1 rounded-md border border-line bg-transparent px-2 text-xs text-ink-dim transition-colors hover:border-gold/45 hover:bg-surface-2 hover:text-ink";
