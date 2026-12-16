"use client";
import { tr } from "@/lib/i18n";

import React, { useCallback, useEffect, useState } from "react";
import { ShieldCheck, UserPlus, Save, Trash2 } from "lucide-react";
import type { RolePermissions } from "@/db/schema";
import { APP_MODULES } from "@/lib/rbac";
import { useSession } from "@/components/AppShell";
import {
  AccessDenied,
  LoadingSkeleton,
  Modal,
  PageHeader,
  StatusBadge,
  ToastBanner,
  btnPrimary,
  btnSecondary,
  inputCls,
  labelCls,
} from "@/components/ui";
import { getInitials } from "@/lib/format";

interface UserRow {
  id: number;
  name: string;
  username: string;
  email: string;
  roleId: number;
  roleName: string;
  phone: string | null;
  jobTitle: string | null;
  isActive: boolean;
}

interface RoleRow {
  id: number;
  name: string;
  description: string;
  permissions: RolePermissions;
  userCount: number;
}

export default function UsersPage() {
  const { user: currentUser, can } = useSession();
  const canRead = can("users", "read");
  const canWrite = can("users", "write");
  const canDelete = can("users", "delete");

  const [tab, setTab] = useState<"users" | "roles">("users");
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [draftPerms, setDraftPerms] = useState<RolePermissions>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userModal, setUserModal] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [form, setForm] = useState({
    name: "",
    username: "",
    email: "",
    password: "",
    roleId: "",
    phone: "",
    jobTitle: "",
  });

  const loadData = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch("/api/users");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load users");
      setUsers(data.users ?? []);
      const rList: RoleRow[] = data.roles ?? [];
      setRoles(rList);
      if (rList.length > 0) {
        setSelectedRoleId((prev) => {
          if (prev !== null) return prev;
          const editable = rList.find((r) => r.name !== "Super Admin") ?? rList[0];
          setDraftPerms(JSON.parse(JSON.stringify(editable.permissions ?? {})));
          return editable.id;
        });
      }
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setLoading(false);
    }
  }, [canRead]);

  useEffect(() => {
    queueMicrotask(() => void loadData());
  }, [loadData]);

  if (!canRead) return <AccessDenied moduleName="Users & Permissions" />;
  if (loading) return <LoadingSkeleton />;

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];

  function selectRole(r: RoleRow) {
    setSelectedRoleId(r.id);
    setDraftPerms(JSON.parse(JSON.stringify(r.permissions ?? {})));
  }

  function togglePerm(
    moduleKey: string,
    action: "read" | "write" | "delete"
  ) {
    if (!selectedRole || selectedRole.name === "Super Admin") return;
    setDraftPerms((prev) => {
      const cur = prev[moduleKey] ?? { read: false, write: false, delete: false };
      const nextVal = !cur[action];
      const next = { ...cur, [action]: nextVal };
      if ((action === "write" || action === "delete") && nextVal) next.read = true;
      if (action === "read" && !nextVal) {
        next.write = false;
        next.delete = false;
      }
      return { ...prev, [moduleKey]: next };
    });
  }

  async function savePermissions() {
    if (!selectedRole) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/roles/${selectedRole.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissions: draftPerms }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save permissions");
      setToast({
        type: "success",
        message: `Saved permissions for ${selectedRole.name}.`,
      });
      await loadData();
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, roleId: Number(form.roleId) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create user");
      setUserModal(false);
      setForm({
        name: "",
        username: "",
        email: "",
        password: "",
        roleId: "",
        phone: "",
        jobTitle: "",
      });
      setToast({ type: "success", message: "User account created." });
      await loadData();
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function changeUserRole(id: number, roleId: number) {
    const res = await fetch(`/api/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleId }),
    });
    if (res.ok) {
      setToast({ type: "success", message: "Role updated." });
      await loadData();
    }
  }

  async function toggleUserActive(u: UserRow) {
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setToast({ type: "error", message: data.error || "Update failed" });
      return;
    }
    setToast({
      type: "success",
      message: u.isActive ? "User deactivated." : "User activated.",
    });
    await loadData();
  }

  async function deleteUser(u: UserRow) {
    if (!confirm(`Delete user account "${u.username}"?`)) return;
    const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setToast({ type: "error", message: data.error || "Delete failed" });
      return;
    }
    setToast({ type: "success", message: "User deleted." });
    await loadData();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Users & Permissions (RBAC)")}
        subtitle={tr("Manage system user accounts, assign roles, and configure module-level access control.")}
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={() => {
                setForm({
                  name: "",
                  username: "",
                  email: "",
                  password: "",
                  roleId: roles[1] ? String(roles[1].id) : String(roles[0]?.id ?? ""),
                  phone: "",
                  jobTitle: "",
                });
                setUserModal(true);
              }}
              className={btnPrimary}
            >
              <UserPlus className="h-4 w-4" />
              
              {tr("Add User Account")}
            </button>
          ) : undefined
        }
      />

      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setTab("users")}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer ${
            tab === "users"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          
          {tr("User Accounts (")}{users.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("roles")}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer ${
            tab === "roles"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          
          {tr("Roles & Permissions Matrix (")}{roles.length})
        </button>
      </div>

      {tab === "users" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("User")}</th>
                <th className="px-4 py-3">{tr("Job Title")}</th>
                <th className="px-4 py-3">{tr("Assigned Role")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
                {canWrite && <th className="px-4 py-3 text-right">{tr("Actions")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-amber-400">
                        {getInitials(u.name)}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{u.name}</p>
                        <p className="text-xs text-slate-500">@{u.username}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {u.jobTitle || u.roleName}
                  </td>
                  <td className="px-4 py-3">
                    {canWrite && u.id !== currentUser.id ? (
                      <select
                        value={String(u.roleId)}
                        onChange={(e) =>
                          changeUserRole(u.id, Number(e.target.value))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
                      >
                        {roles.map((r) => (
                          <option key={r.id} value={String(r.id)}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                        <ShieldCheck className="h-3 w-3 text-amber-600" />
                        {u.roleName}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={u.isActive ? "Active" : "Terminated"}
                      label={u.isActive ? "Active" : "Inactive"}
                    />
                  </td>
                  {canWrite && (
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      {u.id !== currentUser.id && (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleUserActive(u)}
                            className="text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                          >
                            {u.isActive ? "Deactivate" : "Activate"}
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => deleteUser(u)}
                              className="inline-flex rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-4">
            {roles.map((r) => {
              const active = selectedRole?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => selectRole(r)}
                  className={`w-full rounded-xl border p-4 text-left transition cursor-pointer ${
                    active
                      ? "border-amber-500 bg-amber-50/60 shadow-xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-slate-900">{r.name}</p>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                      {r.userCount}  {tr("user")}{r.userCount === 1 ? "" : "s"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{r.description}</p>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-8 overflow-hidden">
            {selectedRole && (
              <>
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {selectedRole.name}  {tr("Permissions")}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {selectedRole.description}
                    </p>
                  </div>
                  {canWrite && selectedRole.name !== "Super Admin" && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={savePermissions}
                      className={btnPrimary}
                    >
                      <Save className="h-4 w-4" />
                      {saving ? "Saving..." : "Save Permissions"}
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3">{tr("System Module")}</th>
                        <th className="px-5 py-3 text-center">{tr("Read")}</th>
                        <th className="px-5 py-3 text-center">{tr("Create / Edit")}</th>
                        <th className="px-5 py-3 text-center">{tr("Delete")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {APP_MODULES.map((m) => {
                        const perm = draftPerms[m.key] ?? {
                          read: false,
                          write: false,
                          delete: false,
                        };
                        const locked =
                          !canWrite || selectedRole.name === "Super Admin";
                        return (
                          <tr key={m.key} className="hover:bg-slate-50/70">
                            <td className="px-5 py-3 font-medium text-slate-900">
                              {tr(m.label)}
                            </td>
                            {(["read", "write", "delete"] as const).map((act) => (
                              <td key={act} className="px-5 py-3 text-center">
                                <input
                                  type="checkbox"
                                  disabled={locked}
                                  checked={Boolean(perm[act])}
                                  onChange={() => togglePerm(m.key, act)}
                                  className="h-4 w-4 rounded border-slate-300 accent-amber-600 cursor-pointer disabled:cursor-not-allowed"
                                />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Create User Modal */}
      <Modal
        open={userModal}
        title={tr("Create System User Account")}
        onClose={() => setUserModal(false)}
      >
        <form onSubmit={createUser} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Full Name *")}</label>
              <input
                required
                className={inputCls}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Username *")}</label>
              <input
                required
                minLength={3}
                className={inputCls}
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="e.g. jsmith"
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Work Email *")}</label>
              <input
                type="email"
                required
                className={inputCls}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Temporary Password *")}</label>
              <input
                type="password"
                minLength={8}
                required
                className={inputCls}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={tr("Min 8 characters")}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Role *")}</label>
              <select
                required
                className={inputCls}
                value={form.roleId}
                onChange={(e) => setForm({ ...form, roleId: e.target.value })}
              >
                {roles.map((r) => (
                  <option key={r.id} value={String(r.id)}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Job Title")}</label>
              <input
                className={inputCls}
                value={form.jobTitle}
                onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Phone")}</label>
              <input
                className={inputCls}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setUserModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              
              {tr("Create User")}
            </button>
          </div>
        </form>
      </Modal>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
