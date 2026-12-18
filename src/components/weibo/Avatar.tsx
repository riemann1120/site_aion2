/**
 * Avatar（RSC）：用户头像圆徽。
 *
 * - 有 avatar → 圆图（object-cover，圆形裁切）；
 * - 无 avatar（null / 空）→ 首字母圆徽兜底（原行为）。
 *
 * avatar 由服务端 hydrate 归一（src/lib/avatar.ts resolveAvatar）：
 * 现行是静态文件 URL（/uploads/avatars/<id>.webp，几 KB，浏览器缓存复用）；
 * 旧数据 dataURL 会在首次读取时懒转换。与用户中心设置同源（user_info.extra.avatar）。
 */

export function Avatar({
  avatar,
  username,
  size = "md",
  className = "",
}: {
  avatar: string | null | undefined;
  username: string;
  /** sm=24 / md=36 / lg=48 / xs=20（首字母字号随尺寸） */
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const initial = username.slice(0, 1).toUpperCase();
  const box =
    size === "xs"
      ? "h-5 w-5 text-[9px]"
      : size === "sm"
        ? "h-6 w-6 text-[10px]"
        : size === "lg"
          ? "h-12 w-12 text-lg"
          : "h-9 w-9 text-sm";
  const base = `flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold/50 bg-gold/15 font-semibold text-gold-soft ${box}`;

  if (avatar) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatar}
        alt=""
        loading="lazy"
        decoding="async"
        className={`${base} object-cover ${className}`}
      />
    );
  }
  return <span className={`${base} ${className}`}>{initial}</span>;
}
