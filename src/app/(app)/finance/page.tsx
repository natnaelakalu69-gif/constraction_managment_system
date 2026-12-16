"use client";
import { tr } from "@/lib/i18n";

import React, { useCallback, useEffect, useState } from "react";
import {
  Wallet,
  Receipt,
  CreditCard,
  AlertCircle,
  Plus,
  RefreshCw,
  Trash2,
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
  currentYearMonth,
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  todayIsoDate,
} from "@/lib/format";

interface ProjectBudget {
  id: number;
  code: string;
  name: string;
  status: string;
  progress: number;
  budget: number;
  totalSpent: number;
  totalPaid: number;
  outstanding: number;
  remainingBudget: number;
  utilizationPct: number;
  materialCost: number;
  laborCost: number;
  clientReceived: number;
}

interface ExpenseRow {
  id: number;
  expenseNo: string;
  projectId: number | null;
  projectName: string | null;
  category: string;
  description: string;
  vendorName: string | null;
  amount: string;
  paidAmount: string;
  expenseDate: string;
  status: string;
  receiptRef: string | null;
}

interface PaymentRow {
  id: number;
  paymentNo: string;
  projectName: string | null;
  direction: string;
  partyName: string;
  amount: string;
  paymentMethod: string;
  referenceNo: string | null;
  paymentDate: string;
  status: string;
  notes: string | null;
}

interface PayrollRow {
  id: number;
  workerId: string;
  fullName: string;
  employmentType: string;
  departmentName: string | null;
  daysPresent: number;
  daysLate: number;
  overtimeHours: string;
  basePay: string;
  overtimePay: string;
  deductions: string;
  netPay: string;
  status: string;
}

export default function FinancePage() {
  const { can, currencySymbol: sym } = useSession();
  const canRead = can("finance", "read");
  const canWrite = can("finance", "write");
  const canDelete = can("finance", "delete");

  const [tab, setTab] = useState<"budgets" | "expenses" | "payments" | "payroll">(
    "budgets"
  );
  const [month, setMonth] = useState(currentYearMonth());
  const [budgets, setBudgets] = useState<ProjectBudget[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [payroll, setPayroll] = useState<PayrollRow[]>([]);
  const [projects, setProjects] = useState<Array<{ id: number; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [expModal, setExpModal] = useState(false);
  const [expForm, setExpForm] = useState({
    projectId: "",
    category: "Material",
    description: "",
    vendorName: "",
    amount: "5000",
    paidAmount: "0",
    expenseDate: todayIsoDate(),
    receiptRef: "",
  });

  const [payModal, setPayModal] = useState(false);
  const [payForm, setPayForm] = useState({
    projectId: "",
    expenseId: "",
    direction: "Outgoing" as "Incoming" | "Outgoing",
    partyName: "",
    amount: "5000",
    paymentMethod: "Bank Transfer",
    referenceNo: "",
    paymentDate: todayIsoDate(),
    notes: "",
  });

  const loadData = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/finance?month=${encodeURIComponent(month)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load finance data");
      setBudgets(data.projectBudgets ?? []);
      setExpenses(data.expenses ?? []);
      setPayments(data.payments ?? []);
      setPayroll(data.payroll ?? []);
      setProjects(data.projects ?? []);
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

  if (!canRead) return <AccessDenied moduleName="Finance & Expenses" />;
  if (loading) return <LoadingSkeleton />;

  async function saveExpense(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...expForm,
          projectId: expForm.projectId ? Number(expForm.projectId) : null,
          amount: Number(expForm.amount),
          paidAmount: Number(expForm.paidAmount || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record expense");
      setExpModal(false);
      setToast({ type: "success", message: "Expense logged." });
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

  async function markExpensePaid(id: number) {
    const res = await fetch(`/api/expenses/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Paid" }),
    });
    if (res.ok) {
      setToast({ type: "success", message: "Expense settled in full." });
      await loadData();
    }
  }

  async function deleteExpense(id: number) {
    if (!confirm("Delete this expense record?")) return;
    const res = await fetch(`/api/expenses/${id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ type: "success", message: "Expense deleted." });
      await loadData();
    }
  }

  async function savePayment(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payForm,
          projectId: payForm.projectId ? Number(payForm.projectId) : null,
          expenseId: payForm.expenseId ? Number(payForm.expenseId) : null,
          amount: Number(payForm.amount),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save payment");
      setPayModal(false);
      setToast({ type: "success", message: "Payment recorded." });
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

  async function generatePayroll() {
    setSaving(true);
    try {
      const res = await fetch("/api/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate", periodMonth: month }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Payroll generation failed");
      setToast({
        type: "success",
        message: `Recalculated payroll from attendance for ${month}.`,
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

  async function updatePayrollStatus(id: number, status: "Approved" | "Paid") {
    const res = await fetch("/api/payroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "updateStatus", id, status }),
    });
    if (res.ok) {
      setToast({ type: "success", message: `Payroll marked ${status}.` });
      await loadData();
    }
  }

  const totalBudget = budgets.reduce((s, b) => s + b.budget, 0);
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const totalPaid = expenses.reduce((s, e) => s + Number(e.paidAmount || 0), 0);
  const outstanding = Math.max(0, totalExpenses - totalPaid);
  const clientIncoming = payments
    .filter((p) => p.direction === "Incoming" && p.status === "Completed")
    .reduce((s, p) => s + Number(p.amount || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Finance, Expenses & Payroll")}
        subtitle={tr("Monitor project budgets, material and labor costs, vendor payments, outstanding balances, and monthly payroll.")}
        actions={
          canWrite ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setPayForm({
                    projectId: projects[0] ? String(projects[0].id) : "",
                    expenseId: "",
                    direction: "Outgoing",
                    partyName: "",
                    amount: "5000",
                    paymentMethod: "Bank Transfer",
                    referenceNo: "",
                    paymentDate: todayIsoDate(),
                    notes: "",
                  });
                  setPayModal(true);
                }}
                className={btnSecondary}
              >
                <CreditCard className="h-4 w-4 text-emerald-600" />
                
                {tr("Record Payment")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setExpForm({
                    projectId: projects[0] ? String(projects[0].id) : "",
                    category: "Material",
                    description: "",
                    vendorName: "",
                    amount: "12000",
                    paidAmount: "0",
                    expenseDate: todayIsoDate(),
                    receiptRef: "",
                  });
                  setExpModal(true);
                }}
                className={btnPrimary}
              >
                <Plus className="h-4 w-4" />
                
                {tr("Log Expense")}
              </button>
            </>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title={tr("Total Project Budgets")}
          value={formatCompactCurrency(totalBudget, sym)}
          subtitle={`${budgets.length} funded projects`}
          icon={<Wallet className="h-5 w-5" />}
          tone="slate"
        />
        <KpiCard
          title={tr("Cumulative Expenses")}
          value={formatCompactCurrency(totalExpenses, sym)}
          subtitle={`${formatCompactCurrency(totalPaid, sym)} settled`}
          icon={<Receipt className="h-5 w-5" />}
          tone="amber"
        />
        <KpiCard
          title={tr("Outstanding Balances")}
          value={formatCompactCurrency(outstanding, sym)}
          subtitle={tr("Unpaid vendor & labor payables")}
          icon={<AlertCircle className="h-5 w-5" />}
          tone={outstanding > 0 ? "rose" : "emerald"}
        />
        <KpiCard
          title={tr("Client Payments Received")}
          value={formatCompactCurrency(clientIncoming, sym)}
          subtitle={tr("Cleared progress billings")}
          icon={<CreditCard className="h-5 w-5" />}
          tone="emerald"
        />
      </div>

      {/* Tabs */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-0.5">
          {[
            { key: "budgets", label: "Project Budgets" },
            { key: "expenses", label: `Daily Expenses (${expenses.length})` },
            { key: "payments", label: `Payments (${payments.length})` },
            { key: "payroll", label: `Payroll (${payroll.length})` },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as typeof tab)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === t.key
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tr(t.label)}
            </button>
          ))}
        </div>

        {tab === "payroll" && (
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
                disabled={saving}
                onClick={generatePayroll}
                className={btnSecondary}
              >
                <RefreshCw className="h-3.5 w-3.5 text-amber-600" />
                
                {tr("Calculate from Attendance")}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Budgets */}
      {tab === "budgets" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Project")}</th>
                <th className="px-4 py-3 text-right">{tr("Budget")}</th>
                <th className="px-4 py-3 text-right">{tr("Material")}</th>
                <th className="px-4 py-3 text-right">{tr("Labor")}</th>
                <th className="px-4 py-3 text-right">{tr("Total Spent")}</th>
                <th className="px-4 py-3 text-right">{tr("Outstanding")}</th>
                <th className="px-4 py-3 text-right">{tr("Remaining")}</th>
                <th className="px-4 py-3">{tr("Utilization")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {budgets.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{b.name}</p>
                    <p className="text-xs text-slate-500 tabular-nums">{b.code}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatCurrency(b.budget, sym)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                    {formatCompactCurrency(b.materialCost, sym)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                    {formatCompactCurrency(b.laborCost, sym)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                    {formatCurrency(b.totalSpent, sym)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-rose-600 tabular-nums">
                    {formatCurrency(b.outstanding, sym)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-semibold tabular-nums ${
                      b.remainingBudget < 0 ? "text-rose-600" : "text-emerald-700"
                    }`}
                  >
                    {formatCurrency(b.remainingBudget, sym)}
                  </td>
                  <td className="px-4 py-3 w-36">
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            b.utilizationPct > 95 ? "bg-rose-500" : "bg-amber-500"
                          }`}
                          style={{ width: `${Math.min(100, b.utilizationPct)}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold tabular-nums">
                        {b.utilizationPct}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Expenses */}
      {tab === "expenses" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Expense #")}</th>
                <th className="px-4 py-3">{tr("Project / Category")}</th>
                <th className="px-4 py-3">{tr("Description")}</th>
                <th className="px-4 py-3 text-right">{tr("Amount")}</th>
                <th className="px-4 py-3 text-right">{tr("Paid")}</th>
                <th className="px-4 py-3 text-right">{tr("Balance")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
                {canWrite && <th className="px-4 py-3 text-right">{tr("Actions")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expenses.map((ex) => {
                const amt = Number(ex.amount);
                const paid = Number(ex.paidAmount);
                const bal = Math.max(0, amt - paid);
                return (
                  <tr key={ex.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-semibold text-slate-900 tabular-nums">
                        {ex.expenseNo}
                      </p>
                      <p className="text-xs text-slate-400 tabular-nums">
                        {formatDate(ex.expenseDate)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">
                        {ex.projectName || "General Overhead"}
                      </p>
                      <p className="text-xs text-amber-700 font-semibold">
                        {ex.category}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-800 max-w-xs truncate">
                        {ex.description}
                      </p>
                      <p className="text-xs text-slate-400">
                        {ex.vendorName || "—"} {ex.receiptRef ? `· ${ex.receiptRef}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">
                      {formatCurrency(amt, sym)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                      {formatCurrency(paid, sym)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-rose-600">
                      {formatCurrency(bal, sym)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={ex.status} />
                    </td>
                    {canWrite && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {ex.status !== "Paid" && (
                          <button
                            type="button"
                            onClick={() => markExpensePaid(ex.id)}
                            className="mr-1.5 rounded-md bg-emerald-600 px-2 py-1 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            
                            {tr("Settle")}
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => deleteExpense(ex.id)}
                            className="inline-flex rounded-md p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Payments */}
      {tab === "payments" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Payment #")}</th>
                <th className="px-4 py-3">{tr("Direction")}</th>
                <th className="px-4 py-3">{tr("Party / Vendor")}</th>
                <th className="px-4 py-3">{tr("Project")}</th>
                <th className="px-4 py-3">{tr("Method & Ref")}</th>
                <th className="px-4 py-3 text-right">{tr("Amount")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-semibold text-slate-900 tabular-nums">
                      {p.paymentNo}
                    </p>
                    <p className="text-xs text-slate-400">
                      {formatDate(p.paymentDate)}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={p.direction} />
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{p.partyName}</p>
                    <p className="text-xs text-slate-500">{p.notes || "—"}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {p.projectName || "General"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {p.paymentMethod}
                    {p.referenceNo ? ` · ${p.referenceNo}` : ""}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-bold tabular-nums ${
                      p.direction === "Incoming"
                        ? "text-emerald-700"
                        : "text-slate-900"
                    }`}
                  >
                    {p.direction === "Incoming" ? "+" : "-"}
                    {formatCurrency(p.amount, sym)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={p.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Payroll */}
      {tab === "payroll" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Worker")}</th>
                <th className="px-4 py-3">{tr("Type")}</th>
                <th className="px-4 py-3 text-right">{tr("Days / OT")}</th>
                <th className="px-4 py-3 text-right">{tr("Base Pay")}</th>
                <th className="px-4 py-3 text-right">{tr("OT Pay")}</th>
                <th className="px-4 py-3 text-right">{tr("Deductions")}</th>
                <th className="px-4 py-3 text-right">{tr("Net Pay")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
                {canWrite && <th className="px-4 py-3 text-right">{tr("Action")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payroll.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    
                    {tr("No payroll calculated for")} {month}  {tr("yet. Click “Calculate from Attendance” above.")}
                  </td>
                </tr>
              ) : (
                payroll.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{row.fullName}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {row.workerId} · {row.departmentName || "General"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.employmentType} />
                    </td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-600">
                      {row.daysPresent}{tr("d ·")} {Number(row.overtimeHours)}{tr("h OT")}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatCurrency(row.basePay, sym)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                      +{formatCurrency(row.overtimePay, sym)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-rose-600">
                      -{formatCurrency(row.deductions, sym)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                      {formatCurrency(row.netPay, sym)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    {canWrite && (
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        {row.status === "Draft" && (
                          <button
                            type="button"
                            onClick={() => updatePayrollStatus(row.id, "Approved")}
                            className="rounded-md bg-sky-50 border border-sky-200 px-2 py-1 text-xs font-semibold text-sky-700 cursor-pointer"
                          >
                            
                            {tr("Approve")}
                          </button>
                        )}
                        {row.status !== "Paid" && (
                          <button
                            type="button"
                            onClick={() => updatePayrollStatus(row.id, "Paid")}
                            className="rounded-md bg-emerald-600 px-2 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            
                            {tr("Mark Paid")}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Log Expense Modal */}
      <Modal
        open={expModal}
        title={tr("Log Project Expense")}
        onClose={() => setExpModal(false)}
      >
        <form onSubmit={saveExpense} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Project")}</label>
              <select
                className={inputCls}
                value={expForm.projectId}
                onChange={(e) =>
                  setExpForm({ ...expForm, projectId: e.target.value })
                }
              >
                <option value="">{tr("General Company Overhead")}</option>
                {projects.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Cost Category *")}</label>
              <select
                className={inputCls}
                value={expForm.category}
                onChange={(e) =>
                  setExpForm({ ...expForm, category: e.target.value })
                }
              >
                <option value="Material">{tr("Material")}</option>
                <option value="Labor">{tr("Labor")}</option>
                <option value="Equipment">{tr("Equipment")}</option>
                <option value="Subcontractor">{tr("Subcontractor")}</option>
                <option value="Overhead">{tr("Overhead")}</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{tr("Description *")}</label>
            <input
              required
              className={inputCls}
              value={expForm.description}
              onChange={(e) =>
                setExpForm({ ...expForm, description: e.target.value })
              }
              placeholder="e.g., Ready-mix concrete delivery batch #8"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Vendor / Payee")}</label>
              <input
                className={inputCls}
                value={expForm.vendorName}
                onChange={(e) =>
                  setExpForm({ ...expForm, vendorName: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Invoice / Receipt Ref")}</label>
              <input
                className={inputCls}
                value={expForm.receiptRef}
                onChange={(e) =>
                  setExpForm({ ...expForm, receiptRef: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Total Amount (")}{sym}) *</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                className={inputCls}
                value={expForm.amount}
                onChange={(e) =>
                  setExpForm({ ...expForm, amount: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Amount Paid Now (")}{sym})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className={inputCls}
                value={expForm.paidAmount}
                onChange={(e) =>
                  setExpForm({ ...expForm, paidAmount: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Expense Date")}</label>
              <input
                type="date"
                required
                className={inputCls}
                value={expForm.expenseDate}
                onChange={(e) =>
                  setExpForm({ ...expForm, expenseDate: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setExpModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              
              {tr("Save Expense")}
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={payModal}
        title={tr("Record Payment")}
        onClose={() => setPayModal(false)}
      >
        <form onSubmit={savePayment} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Direction")}</label>
              <select
                className={inputCls}
                value={payForm.direction}
                onChange={(e) =>
                  setPayForm({
                    ...payForm,
                    direction: e.target.value as "Incoming" | "Outgoing",
                  })
                }
              >
                <option value="Outgoing">{tr("Outgoing (Vendor / Expense)")}</option>
                <option value="Incoming">{tr("Incoming (Client Payment)")}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Project")}</label>
              <select
                className={inputCls}
                value={payForm.projectId}
                onChange={(e) =>
                  setPayForm({ ...payForm, projectId: e.target.value })
                }
              >
                <option value="">{tr("General")}</option>
                {projects.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{tr("Client / Vendor Name *")}</label>
            <input
              required
              className={inputCls}
              value={payForm.partyName}
              onChange={(e) =>
                setPayForm({ ...payForm, partyName: e.target.value })
              }
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>{tr("Amount (")}{sym}) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                className={inputCls}
                value={payForm.amount}
                onChange={(e) =>
                  setPayForm({ ...payForm, amount: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Method")}</label>
              <select
                className={inputCls}
                value={payForm.paymentMethod}
                onChange={(e) =>
                  setPayForm({ ...payForm, paymentMethod: e.target.value })
                }
              >
                <option>{tr("Bank Transfer")}</option>
                <option>{tr("Check")}</option>
                <option>{tr("Cash")}</option>
                <option>{tr("Card")}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Date")}</label>
              <input
                type="date"
                required
                className={inputCls}
                value={payForm.paymentDate}
                onChange={(e) =>
                  setPayForm({ ...payForm, paymentDate: e.target.value })
                }
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>{tr("Wire / Check Reference")}</label>
            <input
              className={inputCls}
              value={payForm.referenceNo}
              onChange={(e) =>
                setPayForm({ ...payForm, referenceNo: e.target.value })
              }
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setPayModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              
              {tr("Record Payment")}
            </button>
          </div>
        </form>
      </Modal>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
