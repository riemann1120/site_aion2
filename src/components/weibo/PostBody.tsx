import Link from "next/link";
import { topicSlug } from "@/lib/weibo/parse";

/**
 * PostBody（S5：正文渲染；@提及/#话题高亮为 <span>，React 默认转义，无 innerHTML）。
 * 纯展示，无状态 → RSC 可直接用（PostCard 为 RSC 时随之下沉）。
 *
 * 规则与 parse.ts 同构：
 *   - @提及：@ + USERNAME_RE（中文/字母/数字/_/-）→ Link /u/<username>（V3）
 *   - #话题：#词#（词长 4–32，词内无 #）→ Link /topic/<slug>（V3；slug = topicSlug(name)）
 * V1 仅高亮；链接化（/topic/<slug>、/u/<username>）随 V3（本文件）。
 */

const TOKEN_RE = /(@[\p{L}\p{N}_-]+|#[^#{}]{4,32}#)/gu;

type Segment =
  | { kind: "text"; text: string }
  | { kind: "mention"; text: string }
  | { kind: "topic"; text: string };

function segment(content: string): Segment[] {
  const segs: Segment[] = [];
  let last = 0;
  for (const m of content.matchAll(TOKEN_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) segs.push({ kind: "text", text: content.slice(last, idx) });
    const tok = m[0];
    segs.push(
      tok.startsWith("#") ? { kind: "topic", text: tok } : { kind: "mention", text: tok },
    );
    last = idx + tok.length;
  }
  if (last < content.length) segs.push({ kind: "text", text: content.slice(last) });
  return segs;
}

export function PostBody({
  content,
  mentionVblogIds,
}: {
  content: string;
  /** D24：提及 username → vblogId（链接 /u/<vblogId>）。缺省/未解析 → 纯文本。 */
  mentionVblogIds?: Record<string, string>;
}) {
  return (
    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
      {segment(content).map((s, i) => {
        if (s.kind === "text") return <span key={i}>{s.text}</span>;
        if (s.kind === "topic") {
          /* V3：#词# → /topic/<slug>（topicSlug 收裸词；s.text = '#词#' → 去两侧 #） */
          const word = s.text.slice(1, -1);
          const slug = topicSlug(word);
          return (
            <Link
              key={i}
              href={`/topic/${slug}`}
              className="text-gold-soft underline decoration-gold/40 underline-offset-2 transition-colors hover:text-gold hover:decoration-gold"
            >
              {s.text}
            </Link>
          );
        }
        /* D24：@username → /u/<vblogId>（s.text = '@username' → 去 @）。
           mentionVblogIds 有该 username → 链接；否则（未解析）纯文本，不连坏链。 */
        const username = s.text.slice(1);
        const vblogId = mentionVblogIds?.[username];
        if (!vblogId) return <span key={i}>{s.text}</span>;
        return (
          <Link
            key={i}
            href={`/u/${vblogId}`}
            className="text-gold-soft underline decoration-gold/40 underline-offset-2 transition-colors hover:text-gold hover:decoration-gold"
          >
            {s.text}
          </Link>
        );
      })}
    </p>
  );
}