/**
 * 后台权限清单（单源）— admin_system.md §4.2。
 *
 * 新增权限只改这里：DB 里 admin_group_permission.permission 存 key；
 * 超级管理员组（is_system=1）在鉴权时恒通过（含未来新增权限），无需回填。
 */

export const PERMISSIONS = [
  {
    key: "admin.access",
    label: "进入后台",
    desc: "进入后台（基线权限）",
    module: "基础",
  },
  {
    key: "events.view",
    label: "查看内容",
    desc: "查看活动 / 新闻后台列表、详情与预览",
    module: "活动与新闻",
  },
  {
    key: "events.edit",
    label: "编辑内容",
    desc: "新建、编辑、保存草稿、提交审核、撤回",
    module: "活动与新闻",
  },
  {
    key: "events.review",
    label: "审核内容",
    desc: "审核通过 / 驳回（不可审自己提交的内容）",
    module: "活动与新闻",
  },
  {
    key: "events.publish",
    label: "直接上线 / 下线",
    desc: "直接上线 / 下线 / 删除草稿（紧急通道，跳过审核）",
    module: "活动与新闻",
  },
  {
    key: "system.admins",
    label: "管理员白名单",
    desc: "管理员白名单增删 / 禁用",
    module: "系统",
  },
  {
    key: "system.groups",
    label: "用户组与权限",
    desc: "用户组与权限配置",
    module: "系统",
  },
  {
    key: "system.audit",
    label: "审计日志",
    desc: "查看审计日志",
    module: "系统",
  },
] as const;

export type AdminPermission = (typeof PERMISSIONS)[number]["key"];

export const ALL_PERMISSIONS: AdminPermission[] = PERMISSIONS.map((p) => p.key);

export function isAdminPermission(v: string): v is AdminPermission {
  return (ALL_PERMISSIONS as string[]).includes(v);
}

/** 权限矩阵展示分组（保持 PERMISSIONS 顺序） */
export const PERMISSION_MODULES: Array<{
  module: string;
  items: Array<{ key: AdminPermission; label: string; desc: string }>;
}> = (() => {
  const out: Array<{
    module: string;
    items: Array<{ key: AdminPermission; label: string; desc: string }>;
  }> = [];
  for (const p of PERMISSIONS) {
    let m = out.find((x) => x.module === p.module);
    if (!m) {
      m = { module: p.module, items: [] };
      out.push(m);
    }
    m.items.push({ key: p.key, label: p.label, desc: p.desc });
  }
  return out;
})();

/** 超级管理员组固定 id = 1（迁移 0006 种子；is_system = 1） */
export const SUPER_GROUP_ID = 1;
export const SUPER_GROUP_NAME = "超级管理员";
