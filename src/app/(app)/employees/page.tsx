"use client";
import { tr } from "@/lib/i18n";

import React, { useCallback, useEffect, useState } from "react";
import {
  Users,
  Briefcase,
  HardHat,
  Plus,
  Search,
  Pencil,
  Trash2,
  Building,
  Phone,
} from "lucide-react";
import { useSession } from "@/components/AppShell";
import {
  AccessDenied,
  KpiCard,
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
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  getInitials,
  todayIsoDate,
} from "@/lib/format";

interface EmployeeRow {
  id: number;
  workerId: string;
  fullName: string;
  departmentId: number | null;
  departmentName: string | null;
  projectId: number | null;
  projectName: string | null;
  jobPosition: string;
  employmentType: "Permanent" | "Contract" | "Day Labor";
  status: "Active" | "On Leave" | "Terminated";
  phone: string;
  email: string | null;
  address: string | null;
  monthlySalary: string;
  dailyRate: string;
  hireDate: string;
}

interface DeptRow {
  id: number;
  code: string;
  name: string;
  description: string | null;
  headName: string | null;
  location: string | null;
  workerCount: number;
}

export default function EmployeesPage() {
  const { can, currencySymbol: sym } = useSession();
  const canRead = can("employees", "read");
  const canWrite = can("employees", "write");
  const canDelete = can("employees", "delete");

  const [tab, setTab] = useState<"employees" | "departments">("employees");
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [departments, setDepartments] = useState<DeptRow[]>([]);
  const [projects, setProjects] = useState<Array<{ id: number; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [empModal, setEmpModal] = useState(false);
  const [editingEmp, setEditingEmp] = useState<EmployeeRow | null>(null);
  const [empForm, setEmpForm] = useState({
    workerId: "",
    fullName: "",
    departmentId: "",
    projectId: "",
    jobPosition: "",
    employmentType: "Permanent" as EmployeeRow["employmentType"],
    status: "Active" as EmployeeRow["status"],
    phone: "",
    email: "",
    address: "",
    monthlySalary: "5200",
    dailyRate: "240",
    hireDate: todayIsoDate(),
  });

  const [deptModal, setDeptModal] = useState(false);
  const [deptForm, setDeptForm] = useState({
    code: "",
    name: "",
    headName: "",
    location: "Field Operations",
    description: "",
  });

  const loadData = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch("/api/employees");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load employees");
      setEmployees(data.employees ?? []);
      setDepartments(data.departments ?? []);
      setProjects(data.projects ?? []);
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

  if (!canRead) return <AccessDenied moduleName="Employees & Workers" />;
  if (loading) return <LoadingSkeleton />;

  function openNewEmp() {
    setEditingEmp(null);
    setEmpForm({
      workerId: "",
      fullName: "",
      departmentId: departments[0] ? String(departments[0].id) : "",
      projectId: projects[0] ? String(projects[0].id) : "",
      jobPosition: "",
      employmentType: "Permanent",
      status: "Active",
      phone: "",
      email: "",
      address: "",
      monthlySalary: "5200",
      dailyRate: "240",
      hireDate: todayIsoDate(),
    });
    setEmpModal(true);
  }

  function openEditEmp(e: EmployeeRow) {
    setEditingEmp(e);
    setEmpForm({
      workerId: e.workerId,
      fullName: e.fullName,
      departmentId: e.departmentId ? String(e.departmentId) : "",
      projectId: e.projectId ? String(e.projectId) : "",
      jobPosition: e.jobPosition,
      employmentType: e.employmentType,
      status: e.status,
      phone: e.phone || "",
      email: e.email || "",
      address: e.address || "",
      monthlySalary: String(Number(e.monthlySalary || 0)),
      dailyRate: String(Number(e.dailyRate || 0)),
      hireDate: e.hireDate,
    });
    setEmpModal(true);
  }

  async function saveEmployee(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...empForm,
        departmentId: empForm.departmentId ? Number(empForm.departmentId) : null,
        projectId: empForm.projectId ? Number(empForm.projectId) : null,
        monthlySalary:
          empForm.employmentType === "Day Labor"
            ? 0
            : Number(empForm.monthlySalary),
        dailyRate: Number(empForm.dailyRate),
      };
      const url = editingEmp
        ? `/api/employees/${editingEmp.id}`
        : "/api/employees";
      const res = await fetch(url, {
        method: editingEmp ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setEmpModal(false);
      setToast({
        type: "success",
        message: editingEmp
          ? "Employee record updated."
          : "Worker registered successfully.",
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

  async function deleteEmployee(id: number, name: string) {
    if (!confirm(`Delete employee record for "${name}"?`)) return;
    const res = await fetch(`/api/employees/${id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ type: "success", message: "Employee deleted." });
      await loadData();
    }
  }

  async function saveDept(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(deptForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add department");
      setDeptModal(false);
      setDeptForm({
        code: "",
        name: "",
        headName: "",
        location: "Field Operations",
        description: "",
      });
      setToast({ type: "success", message: "Department created." });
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

  async function deleteDept(id: number, name: string) {
    if (!confirm(`Delete department "${name}"?`)) return;
    const res = await fetch(`/api/departments/${id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ type: "success", message: "Department removed." });
      await loadData();
    }
  }

  const activeCount = employees.filter((e) => e.status === "Active").length;
  const dayLaborCount = employees.filter(
    (e) => e.employmentType === "Day Labor"
  ).length;
  const monthlySalaryPool = employees
    .filter((e) => e.status === "Active")
    .reduce((s, e) => s + Number(e.monthlySalary || 0), 0);

  const filtered = employees.filter((e) => {
    if (typeFilter !== "All" && e.employmentType !== typeFilter) return false;
    const q = search.trim().toLowerCase();
    return (
      !q ||
      e.fullName.toLowerCase().includes(q) ||
      e.workerId.toLowerCase().includes(q) ||
      e.jobPosition.toLowerCase().includes(q) ||
      (e.departmentName || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Employees & Workers")}
        subtitle={tr("Manage worker IDs, departments, permanent staff, daily labor workers, and salary structures.")}
        actions={
          canWrite ? (
            <>
              <button
                type="button"
                onClick={() => setDeptModal(true)}
                className={btnSecondary}
              >
                <Building className="h-4 w-4 text-slate-600" />
                
                {tr("Add Department")}
              </button>
              <button type="button" onClick={openNewEmp} className={btnPrimary}>
                <Plus className="h-4 w-4" />
                
                {tr("Register Worker")}
              </button>
            </>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title={tr("Total Workforce")}
          value={employees.length}
          subtitle={`${activeCount} currently active`}
          icon={<Users className="h-5 w-5" />}
          tone="slate"
        />
        <KpiCard
          title={tr("Day Labor Workers")}
          value={dayLaborCount}
          subtitle={tr("Paid on daily site rate")}
          icon={<HardHat className="h-5 w-5" />}
          tone="amber"
        />
        <KpiCard
          title={tr("Departments")}
          value={departments.length}
          subtitle={tr("Production & trade lines")}
          icon={<Briefcase className="h-5 w-5" />}
          tone="sky"
        />
        <KpiCard
          title={tr("Base Salary Pool")}
          value={formatCompactCurrency(monthlySalaryPool, sym)}
          subtitle={tr("Monthly salaried staff")}
          icon={<Users className="h-5 w-5" />}
          tone="emerald"
        />
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setTab("employees")}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === "employees"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              
              {tr("Workforce (")}{employees.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("departments")}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === "departments"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              
              {tr("Departments (")}{departments.length})
            </button>
          </div>
          {tab === "employees" && (
            <div className="flex flex-wrap gap-1.5">
              {["All", "Permanent", "Contract", "Day Labor"].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
                    typeFilter === t
                      ? "border-amber-600 bg-amber-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
        {tab === "employees" && (
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr("Search name, ID, role...")}
              className={`${inputCls} pl-9 py-1.5`}
            />
          </div>
        )}
      </div>

      {tab === "employees" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Worker")}</th>
                <th className="px-4 py-3">{tr("Department & Position")}</th>
                <th className="px-4 py-3">{tr("Assigned Project")}</th>
                <th className="px-4 py-3">{tr("Contact")}</th>
                <th className="px-4 py-3">{tr("Type")}</th>
                <th className="px-4 py-3 text-right">{tr("Salary / Rate")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
                {canWrite && <th className="px-4 py-3 text-right">{tr("Actions")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-amber-400">
                        {getInitials(emp.fullName)}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">
                          {emp.fullName}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {emp.workerId}  {tr("· Hired")} {formatDate(emp.hireDate)}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{emp.jobPosition}</p>
                    <p className="text-xs text-slate-500">
                      {emp.departmentName || "General"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {emp.projectName || "Unassigned"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {emp.phone || "—"}
                    </span>
                    {emp.email && (
                      <p className="text-slate-400 truncate max-w-[160px]">
                        {emp.email}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={emp.employmentType} />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                    {emp.employmentType === "Day Labor" ? (
                      <span className="font-semibold text-slate-900">
                        {formatCurrency(emp.dailyRate, sym)}{tr("/day")}
                      </span>
                    ) : (
                      <div>
                        <p className="font-semibold text-slate-900">
                          {formatCurrency(emp.monthlySalary, sym)}/mo
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatCurrency(emp.dailyRate, sym)}{tr("/day")}
                        </p>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={emp.status} />
                  </td>
                  {canWrite && (
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditEmp(emp)}
                        className="mr-1 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-700 cursor-pointer"
                        title={tr("Edit")}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => deleteEmployee(emp.id, emp.fullName)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title={tr("Delete")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {departments.map((d) => (
            <div
              key={d.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                      {d.code}
                    </span>
                    <h3 className="mt-0.5 text-base font-bold text-slate-900">
                      {d.name}
                    </h3>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700 tabular-nums">
                    {d.workerCount}  {tr("workers")}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  {d.description || "No description provided."}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>
                  
                  {tr("Lead:")} <strong className="text-slate-800">{d.headName || "—"}</strong>
                </span>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => deleteDept(d.id, d.name)}
                    className="text-rose-600 hover:underline cursor-pointer"
                  >
                    
                    {tr("Delete")}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Employee Modal */}
      <Modal
        open={empModal}
        title={editingEmp ? "Edit Employee Record" : "Register Employee / Worker"}
        onClose={() => setEmpModal(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={saveEmployee} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Full Name *")}</label>
              <input
                required
                className={inputCls}
                value={empForm.fullName}
                onChange={(e) =>
                  setEmpForm({ ...empForm, fullName: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Worker ID (Auto if blank)")}</label>
              <input
                className={inputCls}
                disabled={Boolean(editingEmp)}
                value={empForm.workerId}
                onChange={(e) =>
                  setEmpForm({ ...empForm, workerId: e.target.value })
                }
                placeholder="WRK-1020"
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Job Position *")}</label>
              <input
                required
                className={inputCls}
                value={empForm.jobPosition}
                onChange={(e) =>
                  setEmpForm({ ...empForm, jobPosition: e.target.value })
                }
                placeholder="e.g., Site Foreman"
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Department")}</label>
              <select
                className={inputCls}
                value={empForm.departmentId}
                onChange={(e) =>
                  setEmpForm({ ...empForm, departmentId: e.target.value })
                }
              >
                <option value="">{tr("General")}</option>
                {departments.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Assigned Project")}</label>
              <select
                className={inputCls}
                value={empForm.projectId}
                onChange={(e) =>
                  setEmpForm({ ...empForm, projectId: e.target.value })
                }
              >
                <option value="">{tr("Unassigned")}</option>
                {projects.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Employment Type")}</label>
              <select
                className={inputCls}
                value={empForm.employmentType}
                onChange={(e) =>
                  setEmpForm({
                    ...empForm,
                    employmentType: e.target.value as EmployeeRow["employmentType"],
                  })
                }
              >
                <option value="Permanent">{tr("Permanent")}</option>
                <option value="Contract">{tr("Contract")}</option>
                <option value="Day Labor">{tr("Day Labor")}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Monthly Salary (")}{sym})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                disabled={empForm.employmentType === "Day Labor"}
                className={inputCls}
                value={
                  empForm.employmentType === "Day Labor"
                    ? "0"
                    : empForm.monthlySalary
                }
                onChange={(e) =>
                  setEmpForm({ ...empForm, monthlySalary: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Daily Rate (")}{sym}) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                className={inputCls}
                value={empForm.dailyRate}
                onChange={(e) =>
                  setEmpForm({ ...empForm, dailyRate: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Phone")}</label>
              <input
                className={inputCls}
                value={empForm.phone}
                onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Email")}</label>
              <input
                type="email"
                className={inputCls}
                value={empForm.email}
                onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Employment Status")}</label>
              <select
                className={inputCls}
                value={empForm.status}
                onChange={(e) =>
                  setEmpForm({
                    ...empForm,
                    status: e.target.value as EmployeeRow["status"],
                  })
                }
              >
                <option value="Active">{tr("Active")}</option>
                <option value="On Leave">{tr("On Leave")}</option>
                <option value="Terminated">{tr("Terminated")}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Hire Date")}</label>
              <input
                type="date"
                className={inputCls}
                value={empForm.hireDate}
                onChange={(e) =>
                  setEmpForm({ ...empForm, hireDate: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setEmpModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? "Saving..." : "Save Worker"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Department Modal */}
      <Modal
        open={deptModal}
        title={tr("Add Department / Production Line")}
        onClose={() => setDeptModal(false)}
      >
        <form onSubmit={saveDept} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Department Name *")}</label>
              <input
                required
                className={inputCls}
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                placeholder="e.g., Steel Fabrication"
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Code (Auto if blank)")}</label>
              <input
                className={inputCls}
                value={deptForm.code}
                onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                placeholder="DEPT-FAB"
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Department Head")}</label>
              <input
                className={inputCls}
                value={deptForm.headName}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, headName: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Base Location")}</label>
              <input
                className={inputCls}
                value={deptForm.location}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, location: e.target.value })
                }
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>{tr("Description")}</label>
            <textarea
              rows={2}
              className={inputCls}
              value={deptForm.description}
              onChange={(e) =>
                setDeptForm({ ...deptForm, description: e.target.value })
              }
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setDeptModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              
              {tr("Create Department")}
            </button>
          </div>
        </form>
      </Modal>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
