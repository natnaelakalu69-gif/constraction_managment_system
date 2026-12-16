"use client";
import { tr } from "@/lib/i18n";

import React, { useCallback, useEffect, useState } from "react";
import {
  Wrench,
  CheckCircle2,
  AlertTriangle,
  Gauge,
  Plus,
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
import { formatCurrency, formatDate, formatNumber, todayIsoDate } from "@/lib/format";

interface EquipmentRow {
  id: number;
  assetCode: string;
  name: string;
  category: string;
  model: string | null;
  serialNumber: string | null;
  status: "Available" | "Allocated" | "Maintenance" | "Retired";
  projectId: number | null;
  projectName: string | null;
  operatorName: string | null;
  usageHours: string;
  dailyCost: string;
  lastMaintenanceDate: string | null;
  nextMaintenanceDate: string | null;
}

interface MaintRow {
  id: number;
  assetCode: string;
  equipmentName: string;
  serviceType: string;
  description: string;
  cost: string;
  performedBy: string;
  serviceDate: string;
  nextDueDate: string | null;
  status: string;
}

export default function EquipmentPage() {
  const { can, currencySymbol: sym } = useSession();
  const canRead = can("equipment", "read");
  const canWrite = can("equipment", "write");
  const canDelete = can("equipment", "delete");

  const [tab, setTab] = useState<"fleet" | "maintenance">("fleet");
  const [equipment, setEquipment] = useState<EquipmentRow[]>([]);
  const [maintenance, setMaintenance] = useState<MaintRow[]>([]);
  const [projects, setProjects] = useState<Array<{ id: number; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [eqModal, setEqModal] = useState(false);
  const [eqForm, setEqForm] = useState({
    name: "",
    category: "Heavy Machinery",
    model: "",
    serialNumber: "",
    projectId: "",
    operatorName: "",
    usageHours: "0",
    dailyCost: "450",
    nextMaintenanceDate: "",
  });

  const [allocModal, setAllocModal] = useState<EquipmentRow | null>(null);
  const [allocForm, setAllocForm] = useState({
    projectId: "",
    operatorName: "",
    status: "Allocated" as EquipmentRow["status"],
    addUsageHours: "0",
  });

  const [maintModal, setMaintModal] = useState(false);
  const [maintForm, setMaintForm] = useState({
    equipmentId: "",
    serviceType: "Preventive",
    description: "",
    cost: "850",
    performedBy: "Central Fleet Workshop",
    serviceDate: todayIsoDate(),
    status: "Completed",
  });

  const loadData = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch("/api/equipment");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load equipment");
      setEquipment(data.equipment ?? []);
      setMaintenance(data.maintenance ?? []);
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

  if (!canRead) return <AccessDenied moduleName="Equipment Management" />;
  if (loading) return <LoadingSkeleton />;

  async function saveEquipment(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/equipment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...eqForm,
          projectId: eqForm.projectId ? Number(eqForm.projectId) : null,
          status: eqForm.projectId ? "Allocated" : "Available",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");
      setEqModal(false);
      setToast({ type: "success", message: "Equipment registered." });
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

  async function saveAllocation(e: React.FormEvent) {
    e.preventDefault();
    if (!allocModal) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/equipment/${allocModal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId:
            allocForm.status === "Available" || !allocForm.projectId
              ? null
              : Number(allocForm.projectId),
          operatorName: allocForm.operatorName,
          status: allocForm.status,
          addUsageHours: Number(allocForm.addUsageHours || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setAllocModal(null);
      setToast({ type: "success", message: "Equipment allocation updated." });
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

  async function saveMaintenance(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/equipment/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...maintForm,
          equipmentId: Number(maintForm.equipmentId),
          cost: Number(maintForm.cost),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setMaintModal(false);
      setToast({ type: "success", message: "Maintenance record logged." });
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

  async function deleteEquipment(id: number, name: string) {
    if (!confirm(`Delete equipment "${name}"?`)) return;
    const res = await fetch(`/api/equipment/${id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ type: "success", message: "Equipment removed." });
      await loadData();
    }
  }

  const available = equipment.filter((e) => e.status === "Available").length;
  const allocated = equipment.filter((e) => e.status === "Allocated").length;
  const inMaint = equipment.filter((e) => e.status === "Maintenance").length;
  const totalHours = equipment.reduce((s, e) => s + Number(e.usageHours || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Equipment & Fleet Management")}
        subtitle={tr("Register machinery, allocate assets to construction sites, log usage hours, and track maintenance.")}
        actions={
          canWrite ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setMaintForm({
                    equipmentId: equipment[0] ? String(equipment[0].id) : "",
                    serviceType: "Preventive",
                    description: "",
                    cost: "850",
                    performedBy: "Central Fleet Workshop",
                    serviceDate: todayIsoDate(),
                    status: "Completed",
                  });
                  setMaintModal(true);
                }}
                className={btnSecondary}
              >
                <Wrench className="h-4 w-4 text-amber-600" />
                
                {tr("Log Maintenance")}
              </button>
              <button
                type="button"
                onClick={() => setEqModal(true)}
                className={btnPrimary}
              >
                <Plus className="h-4 w-4" />
                
                {tr("Register Equipment")}
              </button>
            </>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title={tr("Available Assets")}
          value={available}
          subtitle={`Out of ${equipment.length} total units`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="emerald"
        />
        <KpiCard
          title={tr("Allocated on Site")}
          value={allocated}
          subtitle={tr("Active project deployments")}
          icon={<Wrench className="h-5 w-5" />}
          tone="sky"
        />
        <KpiCard
          title={tr("In Maintenance")}
          value={inMaint}
          subtitle={tr("Workshop service or repair")}
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={inMaint > 0 ? "amber" : "emerald"}
        />
        <KpiCard
          title={tr("Cumulative Usage")}
          value={`${formatNumber(totalHours)} hrs`}
          subtitle={tr("Fleet meter total")}
          icon={<Gauge className="h-5 w-5" />}
          tone="slate"
        />
      </div>

      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setTab("fleet")}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer ${
            tab === "fleet"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          
          {tr("Equipment Fleet (")}{equipment.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("maintenance")}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer ${
            tab === "maintenance"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          
          {tr("Maintenance Records (")}{maintenance.length})
        </button>
      </div>

      {tab === "fleet" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Asset")}</th>
                <th className="px-4 py-3">{tr("Category")}</th>
                <th className="px-4 py-3">{tr("Site Allocation")}</th>
                <th className="px-4 py-3 text-right">{tr("Usage Hours")}</th>
                <th className="px-4 py-3 text-right">{tr("Daily Rate")}</th>
                <th className="px-4 py-3">{tr("Next Service")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
                {canWrite && <th className="px-4 py-3 text-right">{tr("Actions")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {equipment.map((eq) => (
                <tr key={eq.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{eq.name}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {eq.assetCode} {eq.model ? `· ${eq.model}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{eq.category}</td>
                  <td className="px-4 py-3">
                    <p className="text-slate-800 font-medium">
                      {eq.projectName || "Central Yard"}
                    </p>
                    <p className="text-xs text-slate-400">
                      
                      {tr("Operator:")} {eq.operatorName || "Unassigned"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatNumber(eq.usageHours)}  {tr("h")}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                    {formatCurrency(eq.dailyCost, sym)}/d
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                    {formatDate(eq.nextMaintenanceDate)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={eq.status} />
                  </td>
                  {canWrite && (
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setAllocModal(eq);
                          setAllocForm({
                            projectId: eq.projectId ? String(eq.projectId) : "",
                            operatorName: eq.operatorName || "",
                            status: eq.status,
                            addUsageHours: "0",
                          });
                        }}
                        className="mr-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-amber-500 hover:bg-amber-50 cursor-pointer"
                      >
                        
                        {tr("Allocate / Log Hrs")}
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => deleteEquipment(eq.id, eq.name)}
                          className="inline-flex rounded-md p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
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
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Equipment")}</th>
                <th className="px-4 py-3">{tr("Service Type")}</th>
                <th className="px-4 py-3">{tr("Description")}</th>
                <th className="px-4 py-3">{tr("Performed By")}</th>
                <th className="px-4 py-3">{tr("Date")}</th>
                <th className="px-4 py-3 text-right">{tr("Cost")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {maintenance.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">
                      {m.equipmentName}
                    </p>
                    <p className="text-xs text-slate-500">{m.assetCode}</p>
                  </td>
                  <td className="px-4 py-3 font-medium text-amber-700">
                    {m.serviceType}
                  </td>
                  <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                    {m.description}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{m.performedBy}</td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    {formatDate(m.serviceDate)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatCurrency(m.cost, sym)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={m.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Register Equipment Modal */}
      <Modal
        open={eqModal}
        title={tr("Register Equipment Asset")}
        onClose={() => setEqModal(false)}
      >
        <form onSubmit={saveEquipment} className="space-y-4">
          <div>
            <label className={labelCls}>{tr("Equipment Name *")}</label>
            <input
              required
              className={inputCls}
              value={eqForm.name}
              onChange={(e) => setEqForm({ ...eqForm, name: e.target.value })}
              placeholder="e.g., Komatsu PC210 Excavator"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Category")}</label>
              <select
                className={inputCls}
                value={eqForm.category}
                onChange={(e) =>
                  setEqForm({ ...eqForm, category: e.target.value })
                }
              >
                <option>{tr("Heavy Machinery")}</option>
                <option>{tr("Cranes")}</option>
                <option>{tr("Concrete")}</option>
                <option>{tr("Transport")}</option>
                <option>{tr("Power Tools")}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Model")}</label>
              <input
                className={inputCls}
                value={eqForm.model}
                onChange={(e) => setEqForm({ ...eqForm, model: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Serial Number")}</label>
              <input
                className={inputCls}
                value={eqForm.serialNumber}
                onChange={(e) =>
                  setEqForm({ ...eqForm, serialNumber: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Daily Operating Cost (")}{sym})</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className={inputCls}
                value={eqForm.dailyCost}
                onChange={(e) =>
                  setEqForm({ ...eqForm, dailyCost: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Initial Project Allocation")}</label>
              <select
                className={inputCls}
                value={eqForm.projectId}
                onChange={(e) =>
                  setEqForm({ ...eqForm, projectId: e.target.value })
                }
              >
                <option value="">{tr("Available in Central Yard")}</option>
                {projects.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Next Service Date")}</label>
              <input
                type="date"
                className={inputCls}
                value={eqForm.nextMaintenanceDate}
                onChange={(e) =>
                  setEqForm({ ...eqForm, nextMaintenanceDate: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setEqModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              
              {tr("Register Asset")}
            </button>
          </div>
        </form>
      </Modal>

      {/* Allocate / Usage Modal */}
      <Modal
        open={Boolean(allocModal)}
        title={`Manage ${allocModal?.name ?? "Equipment"}`}
        onClose={() => setAllocModal(null)}
      >
        <form onSubmit={saveAllocation} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Availability Status")}</label>
              <select
                className={inputCls}
                value={allocForm.status}
                onChange={(e) =>
                  setAllocForm({
                    ...allocForm,
                    status: e.target.value as EquipmentRow["status"],
                  })
                }
              >
                <option value="Available">{tr("Available")}</option>
                <option value="Allocated">{tr("Allocated")}</option>
                <option value="Maintenance">{tr("Maintenance")}</option>
                <option value="Retired">{tr("Retired")}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Assigned Project")}</label>
              <select
                className={inputCls}
                value={allocForm.projectId}
                onChange={(e) =>
                  setAllocForm({ ...allocForm, projectId: e.target.value })
                }
              >
                <option value="">{tr("Central Yard (Unassigned)")}</option>
                {projects.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Assigned Operator")}</label>
              <input
                className={inputCls}
                value={allocForm.operatorName}
                onChange={(e) =>
                  setAllocForm({ ...allocForm, operatorName: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Add Usage Hours")}</label>
              <input
                type="number"
                min="0"
                step="0.5"
                className={inputCls}
                value={allocForm.addUsageHours}
                onChange={(e) =>
                  setAllocForm({ ...allocForm, addUsageHours: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setAllocModal(null)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              
              {tr("Save Update")}
            </button>
          </div>
        </form>
      </Modal>

      {/* Maintenance Modal */}
      <Modal
        open={maintModal}
        title={tr("Log Maintenance Record")}
        onClose={() => setMaintModal(false)}
      >
        <form onSubmit={saveMaintenance} className="space-y-4">
          <div>
            <label className={labelCls}>{tr("Equipment *")}</label>
            <select
              required
              className={inputCls}
              value={maintForm.equipmentId}
              onChange={(e) =>
                setMaintForm({ ...maintForm, equipmentId: e.target.value })
              }
            >
              {equipment.map((eq) => (
                <option key={eq.id} value={String(eq.id)}>
                  {eq.assetCode} — {eq.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Service Type")}</label>
              <select
                className={inputCls}
                value={maintForm.serviceType}
                onChange={(e) =>
                  setMaintForm({ ...maintForm, serviceType: e.target.value })
                }
              >
                <option>{tr("Preventive")}</option>
                <option>{tr("Repair")}</option>
                <option>{tr("Inspection")}</option>
                <option>{tr("Overhaul")}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Status")}</label>
              <select
                className={inputCls}
                value={maintForm.status}
                onChange={(e) =>
                  setMaintForm({ ...maintForm, status: e.target.value })
                }
              >
                <option>{tr("Completed")}</option>
                <option>{tr("In Progress")}</option>
                <option>{tr("Scheduled")}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Service Cost (")}{sym})</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className={inputCls}
                value={maintForm.cost}
                onChange={(e) =>
                  setMaintForm({ ...maintForm, cost: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Service Date")}</label>
              <input
                type="date"
                required
                className={inputCls}
                value={maintForm.serviceDate}
                onChange={(e) =>
                  setMaintForm({ ...maintForm, serviceDate: e.target.value })
                }
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>{tr("Performed By")}</label>
            <input
              className={inputCls}
              value={maintForm.performedBy}
              onChange={(e) =>
                setMaintForm({ ...maintForm, performedBy: e.target.value })
              }
            />
          </div>
          <div>
            <label className={labelCls}>{tr("Work Description *")}</label>
            <textarea
              rows={2}
              required
              className={inputCls}
              value={maintForm.description}
              onChange={(e) =>
                setMaintForm({ ...maintForm, description: e.target.value })
              }
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setMaintModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              
              {tr("Log Record")}
            </button>
          </div>
        </form>
      </Modal>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
