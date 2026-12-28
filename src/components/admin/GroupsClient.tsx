"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  createGroupAction,
  deleteGroupAction,
  setGroupMembersAction,
  setGroupPermissionsAction,
  updateGroupAction,
} from "@/app/actions/admin-system";
import { PERMISSION_MODULES } from "@/lib/admin/permissions";
import {
  Card,
  Tag,
  btnGoldCls,
  btnSmCls,
  hintCls,
  inputCls,
  labelCls,
} from "./AdminUi";

export interface GroupCardData {
  id: number;
  name: string;
  description: string;
  isSystem: boolean;
  members: Array<{ userId: number; username: string }>;
  permissions: string[];
}

export interface AdminOption {
  userId: number;
  username: string;
}

export function GroupsClient({
  groups,
  admins,
}: {
  groups: GroupCardData[];
  admins: AdminOption[];
}) {
  const router = useRouter();
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const run = async (key: string, fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) => {
    setError("");
    setMessage("");
    setBusy(key);
    try {
      const res = await fn();
      if (!res.ok) {
        setError(res.error ?? "操作失败");
        return false;
      }
      if (res.message) setMessage(res.message);
      router.refresh();
      return true;
    } catch {
      setError("网络异常，请稍后重试");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const create = async () => {
    const ok = await run("create", () =>
      createGroupAction({ name: newName.trim(), description: newDesc.trim() }),
    );
    if (ok) {
      setNewName("");
      setNewDesc("");
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div role="alert" className="rounded-lg border border-ember/35 bg-ember/10 px-3.5 py-2.5 text-[13px] text-ember">
          {error}
        </div>
      )}
      {message && (
        <div role="status" className="rounded-lg border border-jade/35 bg-jade/10 px-3.5 py-2.5 text-[13px] text-jade">
          {message}
        </div>
      )}

      <Card className="p-4">
        <h2 className="text-[13.5px] font-semibold text-ink">新建用户组</h2>
        <p className={`${hintCls} mt-0.5`}>
          用户的有效权限 = 所属各组权限的并集。可以按职能建组（如「活动运营」「审核员」）批量授权。
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-[240px_1fr_auto] md:items-end">
          <div>
            <label className={labelCls}>组名 *（至少 2 个字符）</label>
            <input
              className={inputCls}
              value={newName}
              maxLength={64}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="如：活动运营"
            />
          </div>
          <div>
            <label className={labelCls}>说明</label>
            <input
              className={inputCls}
              value={newDesc}
              maxLength={255}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="这个组负责什么"
            />
          </div>
          <button
            type="button"
            className={btnGoldCls}
            disabled={busy !== null || newName.trim().length < 2}
            onClick={create}
          >
            {busy === "create" ? "创建中…" : "创建用户组"}
          </button>
        </div>
      </Card>

      {groups.map((g) => (
        <GroupCard
          key={`${g.id}:${g.name}:${g.description}:${g.permissions.join(",")}:${g.members.map((m) => m.userId).join(",")}`}
          group={g}
          admins={admins}
          run={run}
          busy={busy}
        />
      ))}
    </div>
  );
}

function GroupCard({
  group,
  admins,
  run,
  busy,
}: {
  group: GroupCardData;
  admins: AdminOption[];
  run: (key: string, fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) => Promise<boolean>;
  busy: string | null;
}) {
  const [name, setName] = useState(group.name);
  const [desc, setDesc] = useState(group.description);
  const [perms, setPerms] = useState<string[]>(
    group.isSystem ? PERMISSION_MODULES.flatMap((m) => m.items.map((i) => i.key)) : group.permissions,
  );
  const [members, setMembers] = useState<number[]>(group.members.map((m) => m.userId));

  const toggle = (arr: string[], k: string) =>
    arr.includes(k) ? arr.filter((x) => x !== k) : [...arr, k];
  const toggleNum = (arr: number[], k: number) =>
    arr.includes(k) ? arr.filter((x) => x !== k) : [...arr, k];

  const memberDirty =
    members.length !== group.members.length ||
    group.members.some((m) => !members.includes(m.userId));
  const permDirty =
    !group.isSystem &&
    (perms.length !== group.permissions.length ||
      group.permissions.some((p) => !perms.includes(p)));
  const infoDirty = !group.isSystem && (name.trim() !== group.name || desc.trim() !== group.description);

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          {group.isSystem ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14px] font-semibold text-ink">{group.name}</span>
                <Tag tone="gold">系统内置</Tag>
              </div>
              <p className="mt-1 text-[12px] text-ink-faint">
                恒拥有全部权限（含未来新增权限），不可改名 / 删除 / 改权限；成员可调整，但至少保留 1 名启用中的超级管理员。
              </p>
            </>
          ) : (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-[200px_1fr_auto] md:items-center">
              <input
                className={inputCls}
                value={name}
                maxLength={64}
                onChange={(e) => setName(e.target.value)}
                aria-label="组名"
              />
              <input
                className={inputCls}
                value={desc}
                maxLength={255}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="说明"
                aria-label="说明"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className={btnSmCls}
                  disabled={busy !== null || !infoDirty || name.trim().length < 2}
                  onClick={() => run(`info-${group.id}`, () => updateGroupAction({ id: group.id, name, description: desc }))}
                >
                  保存信息
                </button>
                <button
                  type="button"
                  className={`${btnSmCls} hover:border-ember/50 hover:text-ember`}
                  disabled={busy !== null}
                  onClick={() => {
                    if (!window.confirm(`删除用户组「${group.name}」？组内成员将失去该组授予的权限。`)) return;
                    run(`delete-${group.id}`, () => deleteGroupAction(group.id));
                  }}
                >
                  删除组
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-0 lg:grid-cols-[minmax(0,1fr)_280px]">
        {/* 权限矩阵 */}
        <div className="border-b border-line p-4 lg:border-b-0 lg:border-r">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-ink">权限</h3>
            {!group.isSystem && (
              <button
                type="button"
                className={btnSmCls}
                disabled={busy !== null || !permDirty}
                onClick={() =>
                  run(`perm-${group.id}`, () => setGroupPermissionsAction(group.id, perms))
                }
              >
                {busy === `perm-${group.id}` ? "保存中…" : "保存权限"}
              </button>
            )}
          </div>
          <div className="space-y-3">
            {PERMISSION_MODULES.map((mod) => (
              <div key={mod.module}>
                <div className="mb-1 text-[11.5px] uppercase tracking-[0.12em] text-ink-faint">
                  {mod.module}
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {mod.items.map((p) => (
                    <label
                      key={p.key}
                      className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-1.5 text-[12.5px] ${
                        perms.includes(p.key)
                          ? "border-gold/35 bg-gold/8"
                          : "border-line bg-surface-2"
                      } ${group.isSystem ? "cursor-default opacity-80" : ""}`}
                      title={p.desc}
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5 h-3.5 w-3.5 accent-[var(--c-gold)]"
                        checked={perms.includes(p.key)}
                        disabled={group.isSystem}
                        onChange={() => setPerms((prev) => toggle(prev, p.key))}
                      />
                      <span className="min-w-0">
                        <span className="block font-medium text-ink">{p.label}</span>
                        <span className="block font-mono text-[10.5px] text-ink-faint">{p.key}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 成员 */}
        <div className="p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-ink">
              成员 <span className="font-mono text-[11.5px] text-ink-faint">{members.length}</span>
            </h3>
            <button
              type="button"
              className={btnSmCls}
              disabled={busy !== null || !memberDirty}
              onClick={() => run(`members-${group.id}`, () => setGroupMembersAction(group.id, members))}
            >
              {busy === `members-${group.id}` ? "保存中…" : "保存成员"}
            </button>
          </div>
          {admins.length === 0 ? (
            <p className="text-[12px] text-ink-faint">白名单为空，先到「管理员」页添加用户。</p>
          ) : (
            <div className="max-h-[300px] space-y-1 overflow-y-auto pr-1">
              {admins.map((a) => (
                <label
                  key={a.userId}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-[12.5px] text-ink-dim hover:bg-surface-2 hover:text-ink"
                >
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 accent-[var(--c-gold)]"
                    checked={members.includes(a.userId)}
                    onChange={() => setMembers((prev) => toggleNum(prev, a.userId))}
                  />
                  {a.username}
                  <span className="font-mono text-[10.5px] text-ink-faint">#{a.userId}</span>
                </label>
              ))}
            </div>
          )}
          <p className={`${hintCls} mt-2`}>仅列出已在白名单中的用户；成员变更下一次请求即生效。</p>
        </div>
      </div>
    </Card>
  );
}
