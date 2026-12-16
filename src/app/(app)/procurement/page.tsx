"use client";
import { tr } from "@/lib/i18n";

import React, { useCallback, useEffect, useState } from "react";
import {
  Truck,
  FileText,
  Plus,
  Star,
  CheckCircle2,
  DollarSign,
  Phone,
  Mail,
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

interface SupplierRow {
  id: number;
  code: string;
  name: string;
  contactPerson: string;
  category: string;
  phone: string;
  email: string | null;
  address: string | null;
  taxId: string | null;
  rating: number;
  status: string;
}

interface PORow {
  id: number;
  poNumber: string;
  supplierId: number;
  supplierName: string;
  projectName: string | null;
  materialName: string | null;
  itemDescription: string;
  quantity: string;
  unitPrice: string;
  totalAmount: string;
  status: string;
  orderDate: string;
  expectedDate: string;
}

export default function ProcurementPage() {
  const { can, currencySymbol: sym } = useSession();
  const canRead = can("procurement", "read");
  const canWrite = can("procurement", "write");
  const canDelete = can("procurement", "delete");

  const [tab, setTab] = useState<"orders" | "suppliers">("orders");
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [orders, setOrders] = useState<PORow[]>([]);
  const [projects, setProjects] = useState<Array<{ id: number; name: string }>>([]);
  const [materials, setMaterials] = useState<
    Array<{ id: number; name: string; unit: string; unitCost: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [supModal, setSupModal] = useState(false);
  const [supForm, setSupForm] = useState({
    name: "",
    contactPerson: "",
    category: "Cement & Concrete",
    phone: "",
    email: "",
    address: "",
    taxId: "",
    rating: "5",
  });

  const [poModal, setPoModal] = useState(false);
  const [poForm, setPoForm] = useState({
    supplierId: "",
    projectId: "",
    materialId: "",
    itemDescription: "",
    quantity: "50",
    unitPrice: "100",
    expectedDate: todayIsoDate(),
    notes: "",
  });

  const loadData = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch("/api/procurement");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load procurement");
      setSuppliers(data.suppliers ?? []);
      setOrders(data.purchaseOrders ?? []);
      setProjects(data.projects ?? []);
      setMaterials(data.materials ?? []);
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

  if (!canRead) return <AccessDenied moduleName="Procurement & Suppliers" />;
  if (loading) return <LoadingSkeleton />;

  async function saveSupplier(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...supForm, rating: Number(supForm.rating) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add supplier");
      setSupModal(false);
      setSupForm({
        name: "",
        contactPerson: "",
        category: "Cement & Concrete",
        phone: "",
        email: "",
        address: "",
        taxId: "",
        rating: "5",
      });
      setToast({ type: "success", message: "Supplier registered." });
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

  async function savePO(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: Number(poForm.supplierId),
          projectId: poForm.projectId ? Number(poForm.projectId) : null,
          materialId: poForm.materialId ? Number(poForm.materialId) : null,
          itemDescription: poForm.itemDescription,
          quantity: Number(poForm.quantity),
          unitPrice: Number(poForm.unitPrice),
          expectedDate: poForm.expectedDate,
          notes: poForm.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create PO");
      setPoModal(false);
      setToast({ type: "success", message: "Purchase order created." });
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

  async function updatePoStatus(id: number, status: string) {
    const res = await fetch(`/api/purchase-orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setToast({ type: "error", message: data.error || "Status update failed" });
      return;
    }
    setToast({
      type: "success",
      message:
        status === "Received"
          ? "PO received and linked material stock incremented!"
          : `PO marked as ${status}.`,
    });
    await loadData();
  }

  async function deleteSupplier(id: number, name: string) {
    if (!confirm(`Remove supplier "${name}"?`)) return;
    const res = await fetch(`/api/suppliers/${id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ type: "success", message: "Supplier removed." });
      await loadData();
    }
  }

  const totalPOValue = orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
  const openPOs = orders.filter(
    (o) => o.status !== "Received" && o.status !== "Cancelled"
  ).length;
  const receivedPOs = orders.filter((o) => o.status === "Received").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Procurement & Suppliers")}
        subtitle={tr("Manage approved vendors, purchase orders, and automated warehouse stock receiving.")}
        actions={
          canWrite ? (
            <>
              <button
                type="button"
                onClick={() => setSupModal(true)}
                className={btnSecondary}
              >
                <Truck className="h-4 w-4 text-slate-600" />
                
                {tr("Add Supplier")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPoForm({
                    supplierId: suppliers[0] ? String(suppliers[0].id) : "",
                    projectId: projects[0] ? String(projects[0].id) : "",
                    materialId: materials[0] ? String(materials[0].id) : "",
                    itemDescription: materials[0]?.name ?? "",
                    quantity: "50",
                    unitPrice: materials[0]?.unitCost ?? "100",
                    expectedDate: todayIsoDate(),
                    notes: "",
                  });
                  setPoModal(true);
                }}
                className={btnPrimary}
              >
                <Plus className="h-4 w-4" />
                
                {tr("New Purchase Order")}
              </button>
            </>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title={tr("Approved Suppliers")}
          value={suppliers.length}
          subtitle={tr("Active material vendors")}
          icon={<Truck className="h-5 w-5" />}
          tone="slate"
        />
        <KpiCard
          title={tr("Open Purchase Orders")}
          value={openPOs}
          subtitle={tr("Awaiting approval or delivery")}
          icon={<FileText className="h-5 w-5" />}
          tone="amber"
        />
        <KpiCard
          title={tr("Received Orders")}
          value={receivedPOs}
          subtitle={tr("Stocked into warehouse")}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="emerald"
        />
        <KpiCard
          title={tr("Total PO Value")}
          value={formatCompactCurrency(totalPOValue, sym)}
          subtitle={tr("Cumulative procurement")}
          icon={<DollarSign className="h-5 w-5" />}
          tone="sky"
        />
      </div>

      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setTab("orders")}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
            tab === "orders"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          
          {tr("Purchase Orders (")}{orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("suppliers")}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
            tab === "suppliers"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          
          {tr("Suppliers Directory (")}{suppliers.length})
        </button>
      </div>

      {tab === "orders" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("PO Number")}</th>
                <th className="px-4 py-3">{tr("Supplier")}</th>
                <th className="px-4 py-3">{tr("Item / Project")}</th>
                <th className="px-4 py-3 text-right">{tr("Qty × Price")}</th>
                <th className="px-4 py-3 text-right">{tr("Total")}</th>
                <th className="px-4 py-3">{tr("Expected")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
                {canWrite && <th className="px-4 py-3 text-right">{tr("Workflow")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((po) => (
                <tr key={po.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    {po.poNumber}
                    <p className="text-xs font-normal text-slate-400">
                      {formatDate(po.orderDate)}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{po.supplierName}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900 max-w-xs truncate">
                      {po.itemDescription}
                    </p>
                    <p className="text-xs text-slate-500">
                      {po.projectName || "Central Stock"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-600 whitespace-nowrap">
                    {formatNumber(po.quantity)} × {formatCurrency(po.unitPrice, sym)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900 whitespace-nowrap">
                    {formatCurrency(po.totalAmount, sym)}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-slate-600 whitespace-nowrap">
                    {formatDate(po.expectedDate)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={po.status} />
                  </td>
                  {canWrite && (
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      {(po.status === "Draft" || po.status === "Submitted") && (
                        <button
                          type="button"
                          onClick={() => updatePoStatus(po.id, "Approved")}
                          className="rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100 cursor-pointer"
                        >
                          
                          {tr("Approve")}
                        </button>
                      )}
                      {po.status === "Approved" && (
                        <button
                          type="button"
                          onClick={() => updatePoStatus(po.id, "Received")}
                          className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          
                          {tr("Mark Received")}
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
          {suppliers.map((s) => (
            <div
              key={s.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs hover:border-slate-300 transition"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                      {s.code} · {s.category}
                    </span>
                    <h3 className="mt-0.5 text-base font-bold text-slate-900">
                      {s.name}
                    </h3>
                  </div>
                  <StatusBadge status={s.status} />
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  
                  {tr("Contact:")} <strong>{s.contactPerson || "—"}</strong>
                </p>
                <div className="mt-3 space-y-1 text-xs text-slate-500">
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" /> {s.phone || "—"}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" /> {s.email || "—"}
                  </p>
                  {s.address && <p className="truncate">{s.address}</p>}
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star
                      key={i}
                      className={`h-3.5 w-3.5 ${
                        i <= s.rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-200"
                      }`}
                    />
                  ))}
                </div>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => deleteSupplier(s.id, s.name)}
                    className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Supplier Modal */}
      <Modal
        open={supModal}
        title={tr("Register New Supplier")}
        onClose={() => setSupModal(false)}
      >
        <form onSubmit={saveSupplier} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelCls}>{tr("Company Name *")}</label>
              <input
                required
                className={inputCls}
                value={supForm.name}
                onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Contact Person")}</label>
              <input
                className={inputCls}
                value={supForm.contactPerson}
                onChange={(e) =>
                  setSupForm({ ...supForm, contactPerson: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Category")}</label>
              <input
                required
                className={inputCls}
                value={supForm.category}
                onChange={(e) =>
                  setSupForm({ ...supForm, category: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Phone")}</label>
              <input
                className={inputCls}
                value={supForm.phone}
                onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Email")}</label>
              <input
                type="email"
                className={inputCls}
                value={supForm.email}
                onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Tax / Registration ID")}</label>
              <input
                className={inputCls}
                value={supForm.taxId}
                onChange={(e) => setSupForm({ ...supForm, taxId: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Rating (1-5)")}</label>
              <select
                className={inputCls}
                value={supForm.rating}
                onChange={(e) =>
                  setSupForm({ ...supForm, rating: e.target.value })
                }
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={String(r)}>
                    {r}  {tr("Stars")}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>{tr("Address")}</label>
              <input
                className={inputCls}
                value={supForm.address}
                onChange={(e) =>
                  setSupForm({ ...supForm, address: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setSupModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              
              {tr("Register Supplier")}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create PO Modal */}
      <Modal
        open={poModal}
        title={tr("Create Purchase Order")}
        subtitle={tr("Linking an inventory material automatically increases stock when marked Received.")}
        onClose={() => setPoModal(false)}
      >
        <form onSubmit={savePO} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Supplier *")}</label>
              <select
                required
                className={inputCls}
                value={poForm.supplierId}
                onChange={(e) =>
                  setPoForm({ ...poForm, supplierId: e.target.value })
                }
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Project")}</label>
              <select
                className={inputCls}
                value={poForm.projectId}
                onChange={(e) =>
                  setPoForm({ ...poForm, projectId: e.target.value })
                }
              >
                <option value="">{tr("Central Warehouse Stock")}</option>
                {projects.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{tr("Link Inventory Material (Optional)")}</label>
            <select
              className={inputCls}
              value={poForm.materialId}
              onChange={(e) => {
                const mat = materials.find((m) => String(m.id) === e.target.value);
                setPoForm({
                  ...poForm,
                  materialId: e.target.value,
                  itemDescription: mat ? mat.name : poForm.itemDescription,
                  unitPrice: mat ? mat.unitCost : poForm.unitPrice,
                });
              }}
            >
              <option value="">{tr("Custom non-stock item")}</option>
              {materials.map((m) => (
                <option key={m.id} value={String(m.id)}>
                  {m.name} ({m.unit})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{tr("Item Description *")}</label>
            <input
              required
              className={inputCls}
              value={poForm.itemDescription}
              onChange={(e) =>
                setPoForm({ ...poForm, itemDescription: e.target.value })
              }
            />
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
                value={poForm.quantity}
                onChange={(e) =>
                  setPoForm({ ...poForm, quantity: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Unit Price (")}{sym}) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                className={inputCls}
                value={poForm.unitPrice}
                onChange={(e) =>
                  setPoForm({ ...poForm, unitPrice: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Expected Delivery *")}</label>
              <input
                type="date"
                required
                className={inputCls}
                value={poForm.expectedDate}
                onChange={(e) =>
                  setPoForm({ ...poForm, expectedDate: e.target.value })
                }
              />
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 px-4 py-2.5 text-sm flex items-center justify-between border border-slate-200">
            <span className="text-slate-600">{tr("Estimated PO Total")}</span>
            <span className="font-bold text-slate-900 tabular-nums">
              {formatCurrency(
                (Number(poForm.quantity) || 0) * (Number(poForm.unitPrice) || 0),
                sym
              )}
            </span>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setPoModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              
              {tr("Create Purchase Order")}
            </button>
          </div>
        </form>
      </Modal>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
