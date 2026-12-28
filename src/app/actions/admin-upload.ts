"use server";

/**
 * 后台图片上传 Server Actions（P3）— admin_system.md §6.1。
 *
 *   uploadEventImageAction(formData)  events.edit：校验 → WebP 转码落盘 → 审计；
 *   listEventImagesAction()           events.view：列出 /uploads/events/ 已上传图片。
 *
 * 注意：Server Action 模块只能导出 async 函数，类型/常量不要在此导出。
 * 图片走 FormData 二进制（非 dataURL），8MB bodySizeLimit 下 5MB 单图安全。
 */

import { AdminAuthError, requirePermission } from "@/lib/admin/auth";
import { logAdminAudit } from "@/lib/admin/audit";
import { listEventImages, uploadEventImage } from "@/lib/admin/upload";
import type { EventImageItem } from "@/lib/admin/upload";

function authError(e: unknown): { ok: false; error: string } | null {
  if (e instanceof AdminAuthError) {
    return { ok: false, error: e.code === "UNAUTHENTICATED" ? "请先登录" : "无权限上传图片" };
  }
  return null;
}

export async function uploadEventImageAction(formData: FormData): Promise<{
  ok: boolean;
  error?: string;
  url?: string;
  thumbUrl?: string;
  width?: number;
  height?: number;
  bytes?: number;
  message?: string;
}> {
  let ctx;
  try {
    ctx = await requirePermission("events.edit");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "无权限上传图片" };
  }

  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "请选择要上传的图片" };
  if (file.size === 0) return { ok: false, error: "图片内容为空" };

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await uploadEventImage(buffer, file.type);
    if (!result.ok) return { ok: false, error: result.message };

    await logAdminAudit({
      actorId: ctx.userId,
      action: "admin.image.upload",
      targetType: "image",
      summary: `上传封面图 ${result.url}（${result.width}×${result.height}，${Math.round(result.bytes / 1024)}KB）`,
      detail: { url: result.url, thumbUrl: result.thumbUrl, bytes: result.bytes },
    });
    return {
      ok: true,
      url: result.url,
      thumbUrl: result.thumbUrl,
      width: result.width,
      height: result.height,
      message: "上传成功",
    };
  } catch (e) {
    console.error("[admin/upload] action failed:", e);
    return { ok: false, error: "上传失败，请稍后重试" };
  }
}

export async function listEventImagesAction(): Promise<{
  ok: boolean;
  error?: string;
  items?: EventImageItem[];
}> {
  try {
    await requirePermission("events.view");
  } catch (e) {
    return authError(e) ?? { ok: false, error: "无权限查看图片库" };
  }
  try {
    const items = await listEventImages();
    return { ok: true, items };
  } catch (e) {
    console.error("[admin/upload] list failed:", e);
    return { ok: false, error: "读取图片库失败" };
  }
}
