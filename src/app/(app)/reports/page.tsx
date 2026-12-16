"use client";
import { tr } from "@/lib/i18n";

import React, { useCallback, useEffect, useState } from "react";
import {
  FileText,
  FileSpreadsheet,
  Download,
  BookmarkPlus,
  Trash2,
} from "lucide-react";
import { useSession } from "@/components/AppShell";
import {
  AccessDenied,
  LoadingSkeleton,
  Modal,
  PageHeader,
  StatusBadge,
  ToastBanner,
  btnDark,
  btnPrimary,
  btnSecondary,
  inputCls,
  labelCls,
} from "@/components/ui";
import {
  currentYearMonth,
  formatCurrency,
  formatDate,
  formatNumber,
} from "@/lib/format";

type ReportTab = "projects" | "inventory" | "attendance" | "financial" | "workers";

interface ReportsData {
  month: string;
  savedReports: Array<{
    id: number;
    reportCode: string;
    title: string;
    reportType: string;
    projectName: string | null;
    periodLabel: string;
    summary: string | null;
    generatedBy: string;
    createdAt: string;
  }>;
  projects: Array<{
    id: number;
    code: string;
    name: string;
    location: string;
    managerName: string;
    status: string;
    progress: number;
    startDate: string;
    completionDate: string;
    budget: number;
    spent: number;
    balance: number;
  }>;
  materials: Array<{
    id: number;
    sku: string;
    name: string;
    category: string;
    unit: string;
    currentStockNum: number;
    minStockNum: number;
    unitCostNum: number;
    stockValue: number;
    stockStatus: string;
  }>;
  workers: Array<{
    id: number;
    workerId: string;
    fullName: string;
    departmentName: string | null;
    projectName: string | null;
    jobPosition: string;
    employmentType: string;
    status: string;
    monthlySalary: string;
    dailyRate: string;
    phone: string;
  }>;
  financials: Array<{
    id: number;
    expenseNo: string;
    projectName: string | null;
    category: string;
    description: string;
    vendorName: string | null;
    amount: string;
    paidAmount: string;
    expenseDate: string;
    status: string;
  }>;
  attendance: Array<{
    workerId: string;
    fullName: string;
    employmentType: string;
    departmentName: string;
    present: number;
    late: number;
    absent: number;
    overtimeHours: number;
  }>;
}

const REPORT_TYPES: Array<{ key: ReportTab; label: string; dbType: string }> = [
  { key: "projects", label: "Project Reports", dbType: "Project" },
  { key: "inventory", label: "Inventory Reports", dbType: "Inventory" },
  { key: "attendance", label: "Attendance Reports", dbType: "Attendance" },
  { key: "financial", label: "Financial Reports", dbType: "Financial" },
  { key: "workers", label: "Worker Reports", dbType: "Worker" },
];

export default function ReportsPage() {
  const { can, currencySymbol: sym } = useSession();
  const canRead = can("reports", "read");
  const canWrite = can("reports", "write");
  const canDelete = can("reports", "delete");

  const [tab, setTab] = useState<ReportTab>("projects");
  const [month, setMonth] = useState(currentYearMonth());
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveModal, setSaveModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    summary: "",
    projectId: "",
  });
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/reports?month=${encodeURIComponent(month)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load reports");
      setData(json);
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setLoading(false);
    }
  }, [canRead, month]);

  useEffect(() => {
    queueMicrotask(() => void loadData());
  }, [loadData]);

  if (!canRead) return <AccessDenied moduleName="Reports & Analytics" />;
  if (loading || !data) return <LoadingSkeleton />;

  const activeMeta = REPORT_TYPES.find((r) => r.key === tab)!;

  async function saveSnapshot(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          reportType: activeMeta.dbType,
          projectId: form.projectId ? Number(form.projectId) : null,
          periodLabel: month,
          summary: form.summary,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Save failed");
      setSaveModal(false);
      setForm({ title: "", summary: "", projectId: "" });
      setToast({ type: "success", message: "Report snapshot saved." });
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

  async function deleteReport(id: number) {
    const res = await fetch(`/api/reports/${id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ type: "success", message: "Saved report removed." });
      await loadData();
    }
  }

  const exportUrl = (format: "pdf" | "xlsx" | "csv") =>
    `/api/reports/export?type=${tab}&format=${format}&month=${encodeURIComponent(month)}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Reports & Analytics")}
        subtitle={tr("Generate audit-ready Project, Inventory, Attendance, Financial, and Worker reports in PDF, Excel (.xlsx), or CSV.")}
        actions={
          <>
            <a href={exportUrl("pdf")} className={btnDark}>
              <FileText className="h-4 w-4 text-amber-400" />
              
              {tr("Export PDF")}
            </a>
            <a href={exportUrl("xlsx")} className={btnPrimary}>
              <FileSpreadsheet className="h-4 w-4" />
              
              {tr("Export Excel")}
            </a>
            <a href={exportUrl("csv")} className={btnSecondary}>
              <Download className="h-4 w-4" />
              CSV
            </a>
          </>
        }
      />

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs xl:flex-row xl:items-center xl:justify-between">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-0.5">
          {REPORT_TYPES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setTab(r.key)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === r.key
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tr(r.label)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className={`${inputCls} w-40 py-1.5`}
          />
          {canWrite && (
            <button
              type="button"
              onClick={() => {
                setForm({
                  title: `${activeMeta.label} — ${month}`,
                  summary: "",
                  projectId: "",
                });
                setSaveModal(true);
              }}
              className={btnSecondary}
            >
              <BookmarkPlus className="h-4 w-4 text-amber-600" />
              
              {tr("Save Snapshot")}
            </button>
          )}
        </div>
      </div>

      {/* Live Preview Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
        {tab === "projects" && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Code")}</th>
                <th className="px-4 py-3">{tr("Project")}</th>
                <th className="px-4 py-3">{tr("Manager")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
                <th className="px-4 py-3 text-right">{tr("Progress")}</th>
                <th className="px-4 py-3 text-right">{tr("Budget")}</th>
                <th className="px-4 py-3 text-right">{tr("Spent")}</th>
                <th className="px-4 py-3 text-right">{tr("Balance")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.projects.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 text-xs font-semibold tabular-nums text-slate-500">
                    {p.code}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-500">{p.location}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{p.managerName}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">
                    {p.progress}%
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatCurrency(p.budget, sym)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-amber-700 font-medium">
                    {formatCurrency(p.spent, sym)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold text-emerald-700">
                    {formatCurrency(p.balance, sym)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "inventory" && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">{tr("Material")}</th>
                <th className="px-4 py-3">{tr("Category")}</th>
                <th className="px-4 py-3 text-right">{tr("Stock")}</th>
                <th className="px-4 py-3 text-right">{tr("Min Level")}</th>
                <th className="px-4 py-3 text-right">{tr("Unit Cost")}</th>
                <th className="px-4 py-3 text-right">{tr("Value")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.materials.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 text-xs font-semibold tabular-nums text-slate-500">
                    {m.sku}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{m.name}</td>
                  <td className="px-4 py-3 text-slate-600">{m.category}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold">
                    {formatNumber(m.currentStockNum)} {m.unit}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-500">
                    {formatNumber(m.minStockNum)} {m.unit}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatCurrency(m.unitCostNum, sym)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold">
                    {formatCurrency(m.stockValue, sym)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={m.stockStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "attendance" && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Worker ID")}</th>
                <th className="px-4 py-3">{tr("Name")}</th>
                <th className="px-4 py-3">{tr("Department")}</th>
                <th className="px-4 py-3">{tr("Type")}</th>
                <th className="px-4 py-3 text-right">{tr("Present")}</th>
                <th className="px-4 py-3 text-right">{tr("Late")}</th>
                <th className="px-4 py-3 text-right">{tr("Absent")}</th>
                <th className="px-4 py-3 text-right">{tr("Overtime")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.attendance.map((a) => (
                <tr key={a.workerId}>
                  <td className="px-4 py-3 text-xs font-semibold tabular-nums text-slate-500">
                    {a.workerId}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {a.fullName}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{a.departmentName}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={a.employmentType} />
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-700 tabular-nums">
                    {a.present}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-amber-700 tabular-nums">
                    {a.late}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-rose-600 tabular-nums">
                    {a.absent}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {a.overtimeHours}  {tr("hrs")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "financial" && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Expense #")}</th>
                <th className="px-4 py-3">{tr("Date")}</th>
                <th className="px-4 py-3">{tr("Project")}</th>
                <th className="px-4 py-3">{tr("Category")}</th>
                <th className="px-4 py-3">{tr("Vendor")}</th>
                <th className="px-4 py-3 text-right">{tr("Amount")}</th>
                <th className="px-4 py-3 text-right">{tr("Paid")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.financials.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3 text-xs font-semibold tabular-nums">
                    {e.expenseNo}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-slate-500">
                    {formatDate(e.expenseDate)}
                  </td>
                  <td className="px-4 py-3 text-slate-800">
                    {e.projectName || "General"}
                  </td>
                  <td className="px-4 py-3 font-medium text-amber-700">
                    {e.category}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {e.vendorName || "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">
                    {formatCurrency(e.amount, sym)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                    {formatCurrency(e.paidAmount, sym)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={e.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "workers" && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Worker ID")}</th>
                <th className="px-4 py-3">{tr("Full Name")}</th>
                <th className="px-4 py-3">{tr("Department")}</th>
                <th className="px-4 py-3">{tr("Position")}</th>
                <th className="px-4 py-3">{tr("Project")}</th>
                <th className="px-4 py-3">{tr("Type")}</th>
                <th className="px-4 py-3 text-right">{tr("Daily Rate")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.workers.map((w) => (
                <tr key={w.id}>
                  <td className="px-4 py-3 text-xs font-semibold tabular-nums text-slate-500">
                    {w.workerId}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {w.fullName}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {w.departmentName || "General"}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{w.jobPosition}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {w.projectName || "Unassigned"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={w.employmentType} />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold">
                    {formatCurrency(w.dailyRate, sym)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={w.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Saved Reports Archive */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">
            
            {tr("Saved Report Snapshots (")}{data.savedReports.length})
          </h2>
        </div>
        <div className="divide-y divide-slate-100">
          {data.savedReports.map((rep) => (
            <div
              key={rep.id}
              className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-amber-700 tabular-nums">
                    {rep.reportCode}
                  </span>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {rep.title}
                  </h3>
                  <StatusBadge status="info" label={rep.reportType} />
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {rep.summary}  {tr("· Period:")} {rep.periodLabel}  {tr("· By")} {rep.generatedBy}
                </p>
              </div>
              {canDelete && (
                <button
                  type="button"
                  onClick={() => deleteReport(rep.id)}
                  className="self-start sm:self-center rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  title={tr("Delete snapshot")}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Save Snapshot Modal */}
      <Modal
        open={saveModal}
        title={tr("Save Report Snapshot")}
        onClose={() => setSaveModal(false)}
      >
        <form onSubmit={saveSnapshot} className="space-y-4">
          <div>
            <label className={labelCls}>{tr("Report Title *")}</label>
            <input
              required
              className={inputCls}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>{tr("Scope Project (Optional)")}</label>
            <select
              className={inputCls}
              value={form.projectId}
              onChange={(e) => setForm({ ...form, projectId: e.target.value })}
            >
              <option value="">{tr("All Projects (Company-wide)")}</option>
              {data.projects.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{tr("Executive Summary Notes")}</label>
            <textarea
              rows={3}
              className={inputCls}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder={tr("Key findings, milestones, or audit comments...")}
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setSaveModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              
              {tr("Save Report")}
            </button>
          </div>
        </form>
      </Modal>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
