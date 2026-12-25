import type { ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import type { GuideBlock } from "@/lib/guides/markdown";

/* ── 行内解析：[文字](url) / **加粗** / *斜体* ─────────────────── */

const INLINE_RE =
  /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\n]+)\*/g;

const linkCls =
  "text-gold-soft underline decoration-dotted underline-offset-2 transition-colors hover:text-gold";

/** 站内保留的既有路由（其余站内链接降级为纯文本，避免 404） */
function resolveInternal(href: string): string | null {
  if (/^\/(guides|leveling|maps|weibo)(\/|$|\?)/.test(href)) return href;
  if (/^\/classes(\/|$)/.test(href)) return "/#classes";
  if (/^\/tools(\/|$)/.test(href)) return "/#tools";
  if (/^\/database(\/|$)/.test(href)) return "/#database";
  return null;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(INLINE_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(text.slice(last, idx));
    const key = `${keyPrefix}-${n++}`;
    if (m[1] !== undefined && m[2] !== undefined) {
      const label = m[1];
      const href = m[2];
      if (/^https?:\/\//.test(href)) {
        out.push(
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={linkCls}
          >
            {label}
          </a>,
        );
      } else if (href.startsWith("/")) {
        const target = resolveInternal(href);
        if (target) {
          out.push(
            <Link key={key} href={target} className={linkCls}>
              {label}
            </Link>,
          );
        } else {
          out.push(<span key={key}>{label}</span>);
        }
      } else {
        out.push(
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={linkCls}
          >
            {label}
          </a>,
        );
      }
    } else if (m[3] !== undefined) {
      out.push(
        <strong key={key} className="font-semibold text-ink">
          {m[3]}
        </strong>,
      );
    } else if (m[4] !== undefined) {
      out.push(
        <em key={key} className="italic text-ink-dim">
          {m[4]}
        </em>,
      );
    }
    last = idx + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/* ── 块渲染 ────────────────────────────────────────────────────── */

function BlockView({ block, k }: { block: GuideBlock; k: string }) {
  switch (block.type) {
    case "h3":
      return (
        <h3 className="pt-2 text-base font-semibold leading-snug text-ink">
          {renderInline(block.text, k)}
        </h3>
      );
    case "label":
      return (
        <p className="font-display text-sm font-bold tracking-wide text-gold-soft">
          {renderInline(block.text, k)}
        </p>
      );
    case "p":
      return (
        <p className="text-[15px] leading-[1.8] text-ink-dim">
          {renderInline(block.text, k)}
        </p>
      );
    case "callout":
      return (
        <p className="rounded-lg border border-gold/25 bg-gold/[0.05] px-3.5 py-2.5 text-sm leading-relaxed text-ink-dim">
          {renderInline(block.text, k)}
        </p>
      );
    case "ul":
      return (
        <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-dim marker:text-gold/60">
          {block.items.map((it, i) => (
            <li key={`${k}-${i}`}>{renderInline(it, `${k}-${i}`)}</li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol className="list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-dim marker:text-gold/70">
          {block.items.map((it, i) => (
            <li key={`${k}-${i}`}>{renderInline(it, `${k}-${i}`)}</li>
          ))}
        </ol>
      );
    case "dots":
      return (
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
          {block.items.map((it, i) => (
            <li
              key={`${k}-${i}`}
              className="flex items-center gap-2 text-sm text-ink-dim"
            >
              <span
                aria-hidden
                className="size-1.5 shrink-0 rounded-full bg-gold/60"
              />
              <span>{renderInline(it, `${k}-${i}`)}</span>
            </li>
          ))}
        </ul>
      );
    case "checklist":
      return (
        <ul className="space-y-1.5">
          {block.items.map((it, i) => (
            <li
              key={`${k}-${i}`}
              className="flex gap-3 text-sm leading-relaxed"
            >
              <span className="mt-0.5 shrink-0 rounded bg-abyss-deep/60 px-1.5 py-0.5 font-mono text-[11px] leading-none text-gold-soft ring-1 ring-inset ring-line">
                {it.badge}
              </span>
              <span className="text-ink-dim">
                {renderInline(it.text, `${k}-${i}`)}
              </span>
            </li>
          ))}
        </ul>
      );
    case "table":
      return (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <table className="w-full text-sm">
            <tbody>
              {block.rows.map((r, i) => (
                <tr
                  key={`${k}-${i}`}
                  className="border-b border-line last:border-0"
                >
                  <th
                    scope="row"
                    className="w-28 px-4 py-2.5 text-left align-top font-mono text-[11px] font-medium uppercase tracking-wider text-gold-soft/80 sm:w-36"
                  >
                    {r.k}
                  </th>
                  <td className="px-4 py-2.5 text-ink-dim">
                    {renderInline(r.v, `${k}-${i}`)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "sources":
      return (
        <div className="rounded-xl border border-line bg-surface p-5">
          {block.title && (
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.18em] text-gold-soft">
              {renderInline(block.title, `${k}-t`)}
            </h3>
          )}
          <ul className="mt-3 space-y-2 text-sm leading-relaxed">
            {block.items.map((it, i) => (
              <li key={`${k}-${i}`} className="text-ink-dim">
                {renderInline(it, `${k}-${i}`)}
              </li>
            ))}
          </ul>
        </div>
      );
    case "cards":
      return (
        <div className="grid gap-3 sm:grid-cols-3">
          {block.items.map((c, i) => {
            const inner = (
              <>
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-gradient-to-br from-surface-2 via-surface to-abyss-deep"
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-gold/15"
                />
                <span className="relative">
                  <span className="block font-display text-sm font-bold text-gold-soft">
                    {c.title}
                  </span>
                  {c.sub && (
                    <span className="mt-0.5 block text-xs text-ink-dim">
                      {c.sub}
                    </span>
                  )}
                  {c.cta && (
                    <span className="mt-2 inline-flex items-center gap-1 font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-soft/80 transition-colors group-hover:text-gold-soft">
                      {c.cta}
                      <span aria-hidden>↗</span>
                    </span>
                  )}
                </span>
              </>
            );
            const cls =
              "group relative flex aspect-video flex-col justify-end overflow-hidden rounded-xl border border-line p-4 transition-colors hover:border-gold/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60";
            return /^https?:\/\//.test(c.href) ? (
              <a
                key={`${k}-${i}`}
                href={c.href}
                target="_blank"
                rel="noopener noreferrer"
                className={cls}
              >
                {inner}
              </a>
            ) : (
              <Link key={`${k}-${i}`} href={c.href} className={cls}>
                {inner}
              </Link>
            );
          })}
        </div>
      );
    case "faq":
      return (
        <div className="space-y-2">
          {block.items.map((it, i) => (
            <details
              key={`${k}-${i}`}
              className="group rounded-lg border border-line bg-surface px-4"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-medium leading-snug text-ink [&::-webkit-details-marker]:hidden">
                <span>{renderInline(it.q, `${k}-q${i}`)}</span>
                <Icon
                  name="chevron"
                  className="h-4 w-4 shrink-0 text-ink-faint transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="border-t border-line pb-3.5 pt-3 text-sm leading-relaxed text-ink-dim">
                {renderInline(it.a, `${k}-a${i}`)}
              </p>
            </details>
          ))}
        </div>
      );
    default:
      return null;
  }
}

/**
 * 攻略正文渲染（服务端）：按 `## ` 分节；FAQ 折叠卡片。
 * 传入单语 blocks；双语由外层包裹 data-lang 容器切换。
 */
export function GuideContent({ blocks }: { blocks: GuideBlock[] }) {
  const sections: { title: string | null; blocks: GuideBlock[] }[] = [];
  for (const b of blocks) {
    if (b.type === "h2") {
      sections.push({ title: b.text, blocks: [] });
    } else {
      if (sections.length === 0) sections.push({ title: null, blocks: [] });
      sections[sections.length - 1].blocks.push(b);
    }
  }
  return (
    <div className="space-y-9">
      {sections.map((sec, si) => (
        <section key={`s-${si}`}>
          {sec.title && (
            <h2 className="font-display text-xl font-bold leading-snug tracking-wide text-gold-soft">
              {renderInline(sec.title, `s${si}`)}
            </h2>
          )}
          <div className="mt-3 space-y-3">
            {sec.blocks.map((b, bi) => (
              <BlockView key={`b-${si}-${bi}`} block={b} k={`b${si}-${bi}`} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
