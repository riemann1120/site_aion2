/**
 * 活动系统展示格式化（纯函数，服务端 / 客户端共用）。
 */

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * 倒计时文本：
 *   long  = "12 天 06:32"（主推卡）/ "05 时 20 分"（不足 1 天）
 *   short = "12 天"（侧栏卡）/ "5 小时"
 * 已过期一律 "已截止"。
 */
export function formatRemaining(ms: number): { long: string; short: string } {
  if (ms <= 0) return { long: "已截止", short: "已截止" };
  const totalMin = Math.floor(ms / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) {
    return {
      long: `${days} 天 ${pad2(hours)}:${pad2(mins)}`,
      short: `${days} 天`,
    };
  }
  return {
    long: `${hours} 时 ${pad2(mins)} 分`,
    short: `${Math.max(hours, 1)} 小时`,
  };
}

/** 千分位数字（投稿数等；服务端与客户端一致，不依赖 locale） */
export function formatCount(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** 正文段落切分（空行分段；段内单换行保留由 whitespace-pre-line 处理） */
export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}
