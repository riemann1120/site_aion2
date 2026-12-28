"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  grantAdminAction,
  removeAdminAction,
  searchUsersAction,
  setAdminGroupsAction,
  setAdminStatusAction,
} from "@/app/actions/admin-system";
import {
  Card,
  EmptyState,
  Pill,
  Tag,
  btnCls,
  btnGoldCls,
  btnSmCls,
  hintCls,
  inputCls,
  labelCls,
} from "./AdminUi";

export interface AdminRowData {
  userId: number;
  username: string;
  title: string;
  status: string;
  createdAtLabel: string;
  groups: Array<{ id: number; name: string; isSystem: boolean }>;
}

export interface GroupOption {
  id: number;
  name: string;
  isSystem: boolean;
}

export function AdminsClient({
  admins,
  groups,
  selfId,
}: {
  admins: AdminRowData[];
  groups: GroupOption[];
  selfId: number;
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [title, setTitle] = useState("");
  const [groupIds, setGroupIds] = useState<number[]>([]);
  const [suggestions, setSuggestions] = useState<
    Array<{ id: number; username: string; status: string }>
  >([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftGroups, setDraftGroups] = useState<number[]>([]);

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

  const doSearch = async () => {
    if (!username.trim()) return;
    setSearching(true);
    setError("");
    try {
      const res = await searchUsersAction(username.trim());
      if (!res.ok) {
        setError(res.error ?? "搜索失败");
        return;
      }
      setSuggestions(res.users ?? []);
      if ((res.users ?? []).length === 0) setError("未找到匹配的站内用户");
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setSearching(false);
    }
  };

  const grant = async () => {
    const ok = await run("grant", () =>
      grantAdminAction({ username: username.trim(), title: title.trim(), groupIds }),
    );
    if (ok) {
      setUsername("");
      setTitle("");
      setGroupIds([]);
      setSuggestions([]);
    }
  };

  const toggle = (arr: number[], id: number) =>
    arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];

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

      {/* 添加管理员 */}
      <Card className="p-4">
        <h2 className="text-[13.5px] font-semibold text-ink">加入后台白名单</h2>
        <p className={`${hintCls} mt-0.5`}>
          只能添加站内已有用户（精确用户名）。加入白名单后还需分配至少一个用户组才会拥有对应权限。
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <div>
            <label className={labelCls}>站内用户名 *</label>
            <div className="flex gap-2">
              <input
                className={inputCls}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="精确用户名"
              />
              <button
                type="button"
                className={`${btnCls} shrink-0 whitespace-nowrap`}
                disabled={searching || !username.trim()}
                onClick={doSearch}
              >
                {searching ? "搜索中…" : "查找"}
              </button>
            </div>
          </div>
          <div>
            <label className={labelCls}>岗位 / 备注</label>
            <input
              className={inputCls}
              value={title}
              maxLength={64}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="如：内容编辑 / 社区运营"
            />
          </div>
          <div>
            <button
              type="button"
              className={btnGoldCls}
              disabled={busy !== null || !username.trim()}
              onClick={grant}
            >
              {busy === "grant" ? "提交中…" : "加入白名单"}
            </button>
          </div>
        </div>

        {suggestions.length > 0 && (
          <div className="mt-3 rounded-lg border border-line bg-surface-2 p-2">
            <div className="px-1 pb-1 text-[11.5px] text-ink-faint">站内用户匹配结果（点击填入）</div>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  className={btnSmCls}
                  onClick={() => {
                    setUsername(u.username);
                    setSuggestions([]);
                  }}
                >
                  {u.username}
                  <span className="text-ink-faint">#{u.id}</span>
                  {u.status !== "active" && <span className="text-ember">已封禁</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-3">
          <label className={labelCls}>同时加入用户组（可稍后调整）</label>
          <div className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <label
                key={g.id}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] ${
                  groupIds.includes(g.id)
                    ? "border-gold/50 bg-gold/10 text-gold-soft"
                    : "border-line bg-surface text-ink-dim hover:text-ink"
                }`}
              >
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-[var(--c-gold)]"
                  checked={groupIds.includes(g.id)}
                  onChange={() => setGroupIds((prev) => toggle(prev, g.id))}
                />
                {g.name}
              </label>
            ))}
          </div>
        </div>
      </Card>

      {/* 白名单列表 */}
      <Card>
        {admins.length === 0 ? (
          <EmptyState>白名单为空。可在上方添加站内用户，或使用 CLI：npm run admin:grant -- &lt;username&gt; --super</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line text-[12px] text-ink-faint">
                  <th className="px-4 py-2.5 font-medium">用户</th>
                  <th className="px-3 py-2.5 font-medium">岗位 / 备注</th>
                  <th className="px-3 py-2.5 font-medium">用户组</th>
                  <th className="px-3 py-2.5 font-medium">状态</th>
                  <th className="px-4 py-2.5 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {admins.map((a) => {
                  const isSelf = a.userId === selfId;
                  const editing = editingId === a.userId;
                  return (
                    <tr
                      key={a.userId}
                      className="border-b border-line/70 align-top text-[13px] last:border-b-0 hover:bg-surface-2"
                    >
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-ink">{a.username}</span>
                          {isSelf && <Tag tone="gold">我</Tag>}
                          {a.groups.some((g) => g.isSystem) && <Tag tone="gold">超管</Tag>}
                        </div>
                        <div className="mt-0.5 font-mono text-[11.5px] text-ink-faint">
                          #{a.userId} · 加入于 {a.createdAtLabel}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-ink-dim">{a.title || "—"}</td>
                      <td className="px-3 py-3">
                        {editing ? (
                          <div className="space-y-2">
                            <div className="flex flex-wrap gap-1.5">
                              {groups.map((g) => (
                                <label
                                  key={g.id}
                                  className="inline-flex cursor-pointer items-center gap-1 text-[12px] text-ink-dim"
                                >
                                  <input
                                    type="checkbox"
                                    className="h-3.5 w-3.5 accent-[var(--c-gold)]"
                                    checked={draftGroups.includes(g.id)}
                                    onChange={() =>
                                      setDraftGroups((prev) => toggle(prev, g.id))
                                    }
                                  />
                                  {g.name}
                                </label>
                              ))}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                className={btnSmCls}
                                disabled={busy !== null}
                                onClick={async () => {
                                  const ok = await run(`groups-${a.userId}`, () =>
                                    setAdminGroupsAction(a.userId, draftGroups),
                                  );
                                  if (ok) setEditingId(null);
                                }}
                              >
                                {busy === `groups-${a.userId}` ? "保存中…" : "保存"}
                              </button>
                              <button
                                type="button"
                                className={btnSmCls}
                                onClick={() => setEditingId(null)}
                              >
                                取消
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {a.groups.length === 0 ? (
                              <span className="text-[12px] text-ink-faint">未分组（无权限）</span>
                            ) : (
                              a.groups.map((g) => (
                                <Tag key={g.id} tone={g.isSystem ? "gold" : undefined}>
                                  {g.name}
                                </Tag>
                              ))
                            )}
                            <button
                              type="button"
                              className={btnSmCls}
                              onClick={() => {
                                setEditingId(a.userId);
                                setDraftGroups(a.groups.map((g) => g.id));
                              }}
                            >
                              改组
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        {a.status === "active" ? (
                          <Pill tone="jade">启用</Pill>
                        ) : (
                          <Pill tone="faint">已禁用</Pill>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            className={btnSmCls}
                            disabled={busy !== null}
                            onClick={() =>
                              run(`status-${a.userId}`, () =>
                                setAdminStatusAction(
                                  a.userId,
                                  a.status === "active" ? "disabled" : "active",
                                ),
                              )
                            }
                          >
                            {a.status === "active" ? "禁用" : "启用"}
                          </button>
                          <button
                            type="button"
                            className={`${btnSmCls} hover:border-ember/50 hover:text-ember disabled:opacity-40`}
                            disabled={busy !== null || isSelf}
                            title={isSelf ? "不能移除自己" : "移出白名单"}
                            onClick={() => {
                              if (!window.confirm(`将「${a.username}」移出后台白名单（同时移除其全部用户组关系）？`))
                                return;
                              run(`remove-${a.userId}`, () => removeAdminAction(a.userId));
                            }}
                          >
                            移除
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="text-[12px] text-ink-faint">
        白名单是后台唯一准入依据（user_info.role 不参与）；禁用或移除后，该账号下一次请求即失去后台访问。
      </p>
    </div>
  );
}
