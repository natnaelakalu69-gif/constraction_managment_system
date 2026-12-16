"use client";
import { tr } from "@/lib/i18n";

import React, { useCallback, useEffect, useState } from "react";
import {
  Package,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Plus,
  Search,
  ClipboardList,
  DollarSign,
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
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  formatNumber,
  todayIsoDate,
} from "@/lib/format";

interface MaterialRow {
  id: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  currentStock: string;
  minStockLevel: string;
  unitCost: string;
  supplierId: number | null;
  supplierName: string | null;
  warehouseLocation: string | null;
}

interface TxRow {
  id: number;
  materialName: string;
  sku: string;
  unit: string;
  projectName: string | null;
  type: string;
  quantity: string;
  unitCost: string;
  totalCost: string;
  referenceNo: string | null;
  performedBy: string | null;
  notes: string | null;
  transactionDate: string;
}

interface RequestRow {
  id: number;
  requestNo: string;
  projectName: string;
  materialName: string;
  unit: string;
  currentStock: string;
  quantity: string;
  requestedBy: string;
  neededByDate: string;
  priority: string;
  status: string;
  notes: string | null;
}

interface ProjectUsage {
  projectId: number;
  projectName: string;
  totalCost: number;
  itemsCount: number;
  lines: Array<{
    materialName: string;
    unit: string;
    quantity: number;
    totalCost: number;
  }>;
}

export default function InventoryPage() {
  const { can, currencySymbol: sym } = useSession();
  const canRead = can("inventory", "read");
  const canWrite = can("inventory", "write");
  const canDelete = can("inventory", "delete");

  const [tab, setTab] = useState<"stock" | "ledger" | "requests" | "usage">("stock");
  const [materials, setMaterials] = useState<MaterialRow[]>([]);
  const [transactions, setTransactions] = useState<TxRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [usageByProject, setUsageByProject] = useState<ProjectUsage[]>([]);
  const [suppliers, setSuppliers] = useState<Array<{ id: number; name: string }>>([]);
  const [projects, setProjects] = useState<Array<{ id: number; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [matModal, setMatModal] = useState(false);
  const [matForm, setMatForm] = useState({
    sku: "",
    name: "",
    category: "Cement & Concrete",
    unit: "Bags",
    currentStock: "100",
    minStockLevel: "25",
    unitCost: "12.00",
    supplierId: "",
    warehouseLocation: "Main Yard A",
  });

  const [txModal, setTxModal] = useState(false);
  const [txForm, setTxForm] = useState({
    materialId: "",
    projectId: "",
    type: "STOCK_IN" as "STOCK_IN" | "STOCK_OUT",
    quantity: "10",
    referenceNo: "",
    transactionDate: todayIsoDate(),
    notes: "",
  });

  const [reqModal, setReqModal] = useState(false);
  const [reqForm, setReqForm] = useState({
    projectId: "",
    materialId: "",
    quantity: "25",
    neededByDate: todayIsoDate(),
    priority: "Normal" as "Low" | "Normal" | "Urgent",
    notes: "",
  });

  const loadData = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch("/api/inventory");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load inventory");
      setMaterials(data.materials ?? []);
      setTransactions(data.transactions ?? []);
      setRequests(data.requests ?? []);
      setUsageByProject(data.usageByProject ?? []);
      setSuppliers(data.suppliers ?? []);
      setProjects(data.projects ?? []);
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Load error",
      });
    } finally {
      setLoading(false);
    }
  }, [canRead]);

  useEffect(() => {
    queueMicrotask(() => void loadData());
  }, [loadData]);

  if (!canRead) return <AccessDenied moduleName="Inventory & Materials" />;
  if (loading) return <LoadingSkeleton />;

  async function saveMaterial(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...matForm,
          supplierId: matForm.supplierId ? Number(matForm.supplierId) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to register material");
      setMatModal(false);
      setMatForm({
        sku: "",
        name: "",
        category: "Cement & Concrete",
        unit: "Bags",
        currentStock: "100",
        minStockLevel: "25",
        unitCost: "12.00",
        supplierId: "",
        warehouseLocation: "Main Yard A",
      });
      setToast({ type: "success", message: "Material registered." });
      await loadData();
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Save failed",
      });
    } finally {
      setSaving(false);
    }
  }

  function openTxModal(type: "STOCK_IN" | "STOCK_OUT", materialId?: number) {
    setTxForm({
      materialId: materialId
        ? String(materialId)
        : materials[0]
        ? String(materials[0].id)
        : "",
      projectId: type === "STOCK_OUT" && projects[0] ? String(projects[0].id) : "",
      type,
      quantity: "10",
      referenceNo: "",
      transactionDate: todayIsoDate(),
      notes: "",
    });
    setTxModal(true);
  }

  async function saveTransaction(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/inventory/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          materialId: Number(txForm.materialId),
          projectId: txForm.projectId ? Number(txForm.projectId) : null,
          type: txForm.type,
          quantity: Number(txForm.quantity),
          referenceNo: txForm.referenceNo,
          transactionDate: txForm.transactionDate,
          notes: txForm.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Transaction failed");
      setTxModal(false);
      setToast({
        type: "success",
        message:
          txForm.type === "STOCK_IN"
            ? "Stock-in recorded and balance updated."
            : "Stock-out issued to site.",
      });
      await loadData();
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Transaction error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function saveRequest(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/inventory/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...reqForm,
          projectId: Number(reqForm.projectId),
          materialId: Number(reqForm.materialId),
          quantity: Number(reqForm.quantity),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setReqModal(false);
      setToast({ type: "success", message: "Material request submitted." });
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

  async function updateRequestStatus(id: number, status: string) {
    const res = await fetch(`/api/inventory/requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setToast({ type: "error", message: data.error || "Update failed" });
      return;
    }
    setToast({
      type: "success",
      message:
        status === "Fulfilled"
          ? "Request fulfilled and stock deducted."
          : `Request marked ${status}.`,
    });
    await loadData();
  }

  async function deleteMaterial(id: number, name: string) {
    if (!confirm(`Delete material "${name}"?`)) return;
    const res = await fetch(`/api/inventory/${id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ type: "success", message: "Material deleted." });
      await loadData();
    }
  }

  const lowStockCount = materials.filter(
    (m) => Number(m.currentStock) <= Number(m.minStockLevel)
  ).length;
  const totalValue = materials.reduce(
    (s, m) => s + Number(m.currentStock) * Number(m.unitCost),
    0
  );
  const pendingReqCount = requests.filter((r) => r.status === "Pending").length;

  const filteredMaterials = materials.filter((m) => {
    const isLow = Number(m.currentStock) <= Number(m.minStockLevel);
    if (onlyLowStock && !isLow) return false;
    const q = search.trim().toLowerCase();
    return (
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.sku.toLowerCase().includes(q) ||
      m.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Inventory & Materials")}
        subtitle={tr("Track material stock balances, stock-in/out movements, site requests, and project consumption.")}
        actions={
          canWrite ? (
            <>
              <button
                type="button"
                onClick={() => openTxModal("STOCK_IN")}
                className={btnSecondary}
              >
                <ArrowDownToLine className="h-4 w-4 text-emerald-600" />
                
                {tr("Stock In")}
              </button>
              <button
                type="button"
                onClick={() => openTxModal("STOCK_OUT")}
                className={btnSecondary}
              >
                <ArrowUpFromLine className="h-4 w-4 text-rose-600" />
                
                {tr("Stock Out")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setReqForm({
                    projectId: projects[0] ? String(projects[0].id) : "",
                    materialId: materials[0] ? String(materials[0].id) : "",
                    quantity: "25",
                    neededByDate: todayIsoDate(),
                    priority: "Normal",
                    notes: "",
                  });
                  setReqModal(true);
                }}
                className={btnSecondary}
              >
                <ClipboardList className="h-4 w-4 text-amber-600" />
                
                {tr("Request")}
              </button>
              <button
                type="button"
                onClick={() => setMatModal(true)}
                className={btnPrimary}
              >
                <Plus className="h-4 w-4" />
                
                {tr("Register Material")}
              </button>
            </>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title={tr("Registered Materials")}
          value={materials.length}
          subtitle={tr("Active warehouse SKUs")}
          icon={<Package className="h-5 w-5" />}
          tone="slate"
        />
        <KpiCard
          title={tr("Total Stock Value")}
          value={formatCompactCurrency(totalValue, sym)}
          subtitle={tr("At current unit cost")}
          icon={<DollarSign className="h-5 w-5" />}
          tone="emerald"
        />
        <KpiCard
          title={tr("Low-Stock Alerts")}
          value={lowStockCount}
          subtitle={tr("At or below min threshold")}
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={lowStockCount > 0 ? "rose" : "emerald"}
        />
        <KpiCard
          title={tr("Pending Requests")}
          value={pendingReqCount}
          subtitle={`${requests.length} total site requests`}
          icon={<ClipboardList className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-0.5">
          {[
            { key: "stock", label: `Stock Balance (${materials.length})` },
            { key: "ledger", label: `Stock-In / Out (${transactions.length})` },
            { key: "requests", label: `Material Requests (${requests.length})` },
            { key: "usage", label: "Usage by Project" },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as typeof tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === t.key
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tr(t.label)}
            </button>
          ))}
        </div>

        {tab === "stock" && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyLowStock(!onlyLowStock)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                onlyLowStock
                  ? "border-rose-300 bg-rose-50 text-rose-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              
              {tr("Low Stock Only (")}{lowStockCount})
            </button>
            <div className="relative w-56">
              <Search className="pointer-events-none absolute left-3 top-2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr("Search SKU or name...")}
                className={`${inputCls} pl-9 py-1.5`}
              />
            </div>
          </div>
        )}
      </div>

      {/* Stock Balance Table */}
      {tab === "stock" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Material / SKU")}</th>
                <th className="px-4 py-3">{tr("Category")}</th>
                <th className="px-4 py-3">{tr("Supplier")}</th>
                <th className="px-4 py-3 text-right">{tr("Stock Balance")}</th>
                <th className="px-4 py-3 text-right">{tr("Min Level")}</th>
                <th className="px-4 py-3 text-right">{tr("Unit Cost")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
                {canWrite && <th className="px-4 py-3 text-right">{tr("Actions")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredMaterials.map((m) => {
                const cur = Number(m.currentStock);
                const min = Number(m.minStockLevel);
                const status =
                  cur === 0 ? "Out of Stock" : cur <= min ? "Low Stock" : "In Stock";
                return (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{m.name}</p>
                      <p className="text-xs text-slate-500">
                        {m.sku} · {m.warehouseLocation || "Main Yard"}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{m.category}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {m.supplierName || "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                      {formatNumber(cur)} {m.unit}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-500">
                      {formatNumber(min)} {m.unit}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {formatCurrency(m.unitCost, sym)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={status} />
                    </td>
                    {canWrite && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openTxModal("STOCK_IN", m.id)}
                          className="mr-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                        >
                          
                          {tr("+ In")}
                        </button>
                        <button
                          type="button"
                          onClick={() => openTxModal("STOCK_OUT", m.id)}
                          className="mr-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                        >
                          
                          {tr("- Out")}
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => deleteMaterial(m.id, m.name)}
                            className="inline-flex rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            title={tr("Delete")}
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

      {/* Transactions Ledger */}
      {tab === "ledger" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Date / Ref")}</th>
                <th className="px-4 py-3">{tr("Type")}</th>
                <th className="px-4 py-3">{tr("Material")}</th>
                <th className="px-4 py-3">{tr("Project")}</th>
                <th className="px-4 py-3 text-right">{tr("Quantity")}</th>
                <th className="px-4 py-3 text-right">{tr("Total Value")}</th>
                <th className="px-4 py-3">{tr("By")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-medium text-slate-900 tabular-nums">
                      {formatDate(tx.transactionDate)}
                    </p>
                    <p className="text-xs text-slate-500">{tx.referenceNo || "—"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={tx.type} />
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{tx.materialName}</p>
                    <p className="text-xs text-slate-500">{tx.notes || tx.sku}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {tx.projectName || "Central Warehouse"}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {tx.type === "STOCK_IN" ? "+" : "-"}
                    {formatNumber(tx.quantity)} {tx.unit}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatCurrency(tx.totalCost, sym)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {tx.performedBy}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Material Requests */}
      {tab === "requests" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Request #")}</th>
                <th className="px-4 py-3">{tr("Project")}</th>
                <th className="px-4 py-3">{tr("Material")}</th>
                <th className="px-4 py-3 text-right">{tr("Qty Requested")}</th>
                <th className="px-4 py-3">{tr("Needed By")}</th>
                <th className="px-4 py-3">{tr("Priority")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
                {canWrite && <th className="px-4 py-3 text-right">{tr("Actions")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums">
                    {r.requestNo}
                    <p className="text-xs font-normal text-slate-500">
                      
                      {tr("By")} {r.requestedBy}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{r.projectName}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{r.materialName}</p>
                    <p className="text-xs text-slate-400">
                      
                      {tr("Available:")} {formatNumber(r.currentStock)} {r.unit}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">
                    {formatNumber(r.quantity)} {r.unit}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                    {formatDate(r.neededByDate)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.priority} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                  {canWrite && (
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      {r.status === "Pending" && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateRequestStatus(r.id, "Approved")}
                            className="rounded-md bg-sky-50 border border-sky-200 px-2 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100 cursor-pointer"
                          >
                            
                            {tr("Approve")}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateRequestStatus(r.id, "Rejected")}
                            className="rounded-md bg-rose-50 border border-rose-200 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            
                            {tr("Reject")}
                          </button>
                        </>
                      )}
                      {(r.status === "Pending" || r.status === "Approved") && (
                        <button
                          type="button"
                          onClick={() => updateRequestStatus(r.id, "Fulfilled")}
                          className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          
                          {tr("Issue Stock")}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Material Usage by Project */}
      {tab === "usage" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {usageByProject.map((u) => (
            <div
              key={u.projectId}
              className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {u.projectName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {u.itemsCount}  {tr("issue transaction(s)")}
                  </p>
                </div>
                <span className="text-sm font-bold text-amber-700 tabular-nums">
                  {formatCurrency(u.totalCost, sym)}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {u.lines.map((line) => (
                  <div
                    key={line.materialName}
                    className="flex items-center justify-between px-5 py-2.5 text-sm"
                  >
                    <span className="text-slate-700">{line.materialName}</span>
                    <span className="text-xs font-semibold text-slate-900 tabular-nums">
                      {formatNumber(line.quantity)} {line.unit} ·{" "}
                      {formatCurrency(line.totalCost, sym)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Register Material Modal */}
      <Modal
        open={matModal}
        title={tr("Register New Material")}
        onClose={() => setMatModal(false)}
      >
        <form onSubmit={saveMaterial} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelCls}>{tr("Material Name *")}</label>
              <input
                required
                className={inputCls}
                value={matForm.name}
                onChange={(e) => setMatForm({ ...matForm, name: e.target.value })}
                placeholder="e.g., Ready-Mix Concrete M30"
              />
            </div>
            <div>
              <label className={labelCls}>{tr("SKU (Auto if blank)")}</label>
              <input
                className={inputCls}
                value={matForm.sku}
                onChange={(e) => setMatForm({ ...matForm, sku: e.target.value })}
                placeholder="MAT-CNC-15"
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Category *")}</label>
              <select
                className={inputCls}
                value={matForm.category}
                onChange={(e) =>
                  setMatForm({ ...matForm, category: e.target.value })
                }
              >
                <option>{tr("Cement & Concrete")}</option>
                <option>{tr("Steel & Rebar")}</option>
                <option>{tr("Timber & Formwork")}</option>
                <option>{tr("MEP & Electrical")}</option>
                <option>{tr("Masonry")}</option>
                <option>{tr("Finishing & Glazing")}</option>
                <option>{tr("Safety & Hardware")}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Unit *")}</label>
              <input
                required
                className={inputCls}
                value={matForm.unit}
                onChange={(e) => setMatForm({ ...matForm, unit: e.target.value })}
                placeholder={tr("Bags, Tons, Pieces, Meters")}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Unit Cost (")}{sym})</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                className={inputCls}
                value={matForm.unitCost}
                onChange={(e) =>
                  setMatForm({ ...matForm, unitCost: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Opening Stock")}</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                className={inputCls}
                value={matForm.currentStock}
                onChange={(e) =>
                  setMatForm({ ...matForm, currentStock: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Min Stock Alert Level")}</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                className={inputCls}
                value={matForm.minStockLevel}
                onChange={(e) =>
                  setMatForm({ ...matForm, minStockLevel: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Preferred Supplier")}</label>
              <select
                className={inputCls}
                value={matForm.supplierId}
                onChange={(e) =>
                  setMatForm({ ...matForm, supplierId: e.target.value })
                }
              >
                <option value="">{tr("Select supplier")}</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Warehouse Location")}</label>
              <input
                className={inputCls}
                value={matForm.warehouseLocation}
                onChange={(e) =>
                  setMatForm({ ...matForm, warehouseLocation: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setMatModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? "Saving..." : "Register Material"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Stock In / Out Modal */}
      <Modal
        open={txModal}
        title={
          txForm.type === "STOCK_IN"
            ? "Record Material Stock-In"
            : "Issue Material Stock-Out"
        }
        onClose={() => setTxModal(false)}
      >
        <form onSubmit={saveTransaction} className="space-y-4">
          <div>
            <label className={labelCls}>{tr("Material *")}</label>
            <select
              required
              className={inputCls}
              value={txForm.materialId}
              onChange={(e) =>
                setTxForm({ ...txForm, materialId: e.target.value })
              }
            >
              {materials.map((m) => (
                <option key={m.id} value={String(m.id)}>
                  {m.name}  {tr("(Available:")} {formatNumber(m.currentStock)} {m.unit})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Quantity *")}</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                className={inputCls}
                value={txForm.quantity}
                onChange={(e) =>
                  setTxForm({ ...txForm, quantity: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Date *")}</label>
              <input
                type="date"
                required
                className={inputCls}
                value={txForm.transactionDate}
                onChange={(e) =>
                  setTxForm({ ...txForm, transactionDate: e.target.value })
                }
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>
              {txForm.type === "STOCK_OUT"
                ? "Assign to Project (Usage Tracking)"
                : "Project (Optional)"}
            </label>
            <select
              className={inputCls}
              value={txForm.projectId}
              onChange={(e) => setTxForm({ ...txForm, projectId: e.target.value })}
            >
              <option value="">{tr("Central Warehouse")}</option>
              {projects.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{tr("Reference No (GRN / Issue Slip)")}</label>
            <input
              className={inputCls}
              value={txForm.referenceNo}
              onChange={(e) =>
                setTxForm({ ...txForm, referenceNo: e.target.value })
              }
              placeholder={tr("Auto-generated if left blank")}
            />
          </div>
          <div>
            <label className={labelCls}>{tr("Notes")}</label>
            <textarea
              rows={2}
              className={inputCls}
              value={txForm.notes}
              onChange={(e) => setTxForm({ ...txForm, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setTxModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving
                ? "Recording..."
                : txForm.type === "STOCK_IN"
                ? "Confirm Stock-In"
                : "Confirm Stock-Out"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Material Request Modal */}
      <Modal
        open={reqModal}
        title={tr("Create Site Material Request")}
        onClose={() => setReqModal(false)}
      >
        <form onSubmit={saveRequest} className="space-y-4">
          <div>
            <label className={labelCls}>{tr("Project *")}</label>
            <select
              required
              className={inputCls}
              value={reqForm.projectId}
              onChange={(e) =>
                setReqForm({ ...reqForm, projectId: e.target.value })
              }
            >
              {projects.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{tr("Material *")}</label>
            <select
              required
              className={inputCls}
              value={reqForm.materialId}
              onChange={(e) =>
                setReqForm({ ...reqForm, materialId: e.target.value })
              }
            >
              {materials.map((m) => (
                <option key={m.id} value={String(m.id)}>
                  {m.name} ({m.unit})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>{tr("Quantity *")}</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                className={inputCls}
                value={reqForm.quantity}
                onChange={(e) =>
                  setReqForm({ ...reqForm, quantity: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Needed By *")}</label>
              <input
                type="date"
                required
                className={inputCls}
                value={reqForm.neededByDate}
                onChange={(e) =>
                  setReqForm({ ...reqForm, neededByDate: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Priority")}</label>
              <select
                className={inputCls}
                value={reqForm.priority}
                onChange={(e) =>
                  setReqForm({
                    ...reqForm,
                    priority: e.target.value as "Low" | "Normal" | "Urgent",
                  })
                }
              >
                <option value="Low">{tr("Low")}</option>
                <option value="Normal">{tr("Normal")}</option>
                <option value="Urgent">{tr("Urgent")}</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{tr("Notes")}</label>
            <textarea
              rows={2}
              className={inputCls}
              value={reqForm.notes}
              onChange={(e) => setReqForm({ ...reqForm, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setReqModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              
              {tr("Submit Request")}
            </button>
          </div>
        </form>
      </Modal>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
