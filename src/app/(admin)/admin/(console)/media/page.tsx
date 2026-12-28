import { NavPath } from "@/components/NavPath";
import { MediaLibrary } from "@/components/admin/MediaLibrary";
import { Forbidden, PageHead } from "@/components/admin/AdminUi";
import { getAdminContext, hasPermission } from "@/lib/admin/auth";

export const instant = false;
export const metadata = { title: "图片库 · 后台" };

/** /admin/media — 活动 / 新闻封面图片上传与浏览（P3） */
export default async function AdminMediaPage() {
  const ctx = await getAdminContext();
  if (!ctx || !hasPermission(ctx, "events.view")) return <Forbidden need="查看内容" />;

  return (
    <>
      <NavPath path="/admin/media" />
      <PageHead
        title="图片库"
        desc="上传与管理活动 / 新闻封面图。文件以 WebP 落盘 public/uploads/events/，线上由 nginx /uploads/ 直出：上传即生效，无需重新编译或重启站点。"
      />
      <MediaLibrary canUpload={hasPermission(ctx, "events.edit")} />
    </>
  );
}
