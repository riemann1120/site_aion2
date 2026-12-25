import Link from "next/link";

/**
 * 页码分页（论坛列表 / 楼层分页）：基于当前 query 覆盖 page 参数；
 * 页码窗口 = 当前页 ±2 + 首尾，省略号用「…」。
 */
export function Pagination({
  page,
  pageCount,
  basePath,
  query = {},
}: {
  page: number;
  pageCount: number;
  basePath: string;
  query?: Record<string, string | undefined>;
}) {
  if (pageCount <= 1) return null;

  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v) sp.set(k, v);
    }
    sp.set("page", String(p));
    return `${basePath}?${sp.toString()}`;
  };

  const items = pageWindow(page, pageCount);
  const cell =
    "inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-xs tabular-nums transition-colors";
  const idle = "border-line bg-surface/70 text-ink-dim hover:border-gold/40 hover:text-ink";
  const active = "border-gold/50 bg-gold/10 font-semibold text-gold-soft";
  const disabled = "border-line/50 text-ink-faint/50 cursor-not-allowed";

  return (
    <nav
      aria-label="分页"
      className="flex flex-wrap items-center justify-center gap-1.5 pt-2"
    >
      {page > 1 ? (
        <Link href={href(page - 1)} className={`${cell} ${idle}`} rel="prev">
          上一页
        </Link>
      ) : (
        <span className={`${cell} ${disabled}`} aria-disabled>
          上一页
        </span>
      )}

      {items.map((it, i) =>
        it === "…" ? (
          <span key={`gap-${i}`} className="px-1 text-xs text-ink-faint">
            …
          </span>
        ) : it === page ? (
          <span key={it} className={`${cell} ${active}`} aria-current="page">
            {it}
          </span>
        ) : (
          <Link key={it} href={href(it)} className={`${cell} ${idle}`}>
            {it}
          </Link>
        ),
      )}

      {page < pageCount ? (
        <Link href={href(page + 1)} className={`${cell} ${idle}`} rel="next">
          下一页
        </Link>
      ) : (
        <span className={`${cell} ${disabled}`} aria-disabled>
          下一页
        </span>
      )}
    </nav>
  );
}

/** 页码窗口（当前页 ±2、首尾始终在；相邻 gap > 1 插省略号） */
function pageWindow(page: number, pageCount: number): Array<number | "…"> {
  const set = new Set<number>([1, pageCount]);
  for (let p = page - 2; p <= page + 2; p += 1) {
    if (p >= 1 && p <= pageCount) set.add(p);
  }
  const sorted = [...set].sort((a, b) => a - b);
  const out: Array<number | "…"> = [];
  let prev = 0;
  for (const p of sorted) {
    if (prev && p - prev > 1) out.push("…");
    out.push(p);
    prev = p;
  }
  return out;
}
