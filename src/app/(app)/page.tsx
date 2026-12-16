"use client";
import { tr } from "@/lib/i18n";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Users,
  CalendarCheck2,
  Package,
  Wallet,
  TrendingUp,
  Wrench,
  AlertTriangle,
  ArrowUpRight,
  Clock,
  MapPin,
  Plus,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { useSession } from "@/components/AppShell";
import {
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  btnPrimary,
  btnSecondary,
} from "@/components/ui";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  formatNumber,
} from "@/lib/format";
import { projectImageSrc } from "@/lib/images";

interface DashboardPayload {
  kpis: {
    totalProjects: number;
    activeProjects: number;
    completedProjects: number;
    planningProjects: number;
    onHoldProjects: number;
    avgProgress: number;
    totalWorkers: number;
    activeWorkers: number;
    dayLaborWorkers: number;
    presentToday: number;
    lateToday: number;
    absentToday: number;
    overtimeToday: number;
    attendanceRate: number;
    totalMaterials: number;
    availableMaterialsCount: number;
    lowStockCount: number;
    totalStockValue: number;
    totalBudget: number;
    totalExpenses: number;
    totalPaidExpenses: number;
    outstandingBalance: number;
    totalIncoming: number;
    totalEquipment: number;
    availableEquipment: number;
    allocatedEquipment: number;
    maintenanceEquipment: number;
    openPOs: number;
    totalSuppliers: number;
  };
  projectBudgetChart: Array<{
    name: string;
    fullName: string;
    budget: number;
    spent: number;
    progress: number;
  }>;
  expenseCategoryChart: Array<{ name: string; value: number }>;
  attendanceChart: Array<{
    date: string;
    present: number;
    late: number;
    absent: number;
  }>;
  projects: Array<{
    id: number;
    code: string;
    name: string;
    location: string;
    managerName: string;
    status: string;
    progress: number;
    completionDate: string;
    imageUrl: string | null;
    budgetNum: number;
    spentNum: number;
  }>;
  lowStockMaterials: Array<{
    id: number;
    sku: string;
    name: string;
    unit: string;
    currentStock: number;
    minStockLevel: number;
    warehouseLocation: string | null;
  }>;
  materialRequests: Array<{
    id: number;
    requestNo: string;
    quantity: string;
    unit: string;
    requestedBy: string;
    neededByDate: string;
    priority: string;
    status: string;
    projectName: string;
    materialName: string;
  }>;
  recentTasks: Array<{
    id: number;
    title: string;
    assigneeName: string | null;
    priority: string;
    status: string;
    dueDate: string;
    completionPct: number;
    projectName: string;
  }>;
}

const PIE_COLORS = ["#0F172A", "#D97706", "#0284C7", "#059669", "#64748B"];

export default function DashboardPage() {
  const { user, currencySymbol: sym, can } = useSession();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load dashboard");
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSkeleton />;
  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error || "Unable to load dashboard."}
      </div>
    );
  }

  const k = data.kpis;
  const budgetUtilPct =
    k.totalBudget > 0 ? Math.round((k.totalExpenses / k.totalBudget) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Executive Dashboard")}
        subtitle={`Welcome back, ${user.name}. Live operational overview across all active construction sites.`}
        actions={
          <>
            {can("attendance", "write") && (
              <Link href="/attendance" className={btnSecondary}>
                <CalendarCheck2 className="h-4 w-4 text-slate-600" />
                
                {tr("Mark Attendance")}
              </Link>
            )}
            {can("projects", "write") && (
              <Link href="/projects" className={btnPrimary}>
                <Plus className="h-4 w-4" />
                
                {tr("Manage Projects")}
              </Link>
            )}
          </>
        }
      />

      {/* Low-stock subtle callout if present */}
      {k.lowStockCount > 0 && can("inventory", "read") && (
        <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong className="font-semibold">{k.lowStockCount}  {tr("materials")}</strong>  {tr("are at or below minimum stock thresholds and need replenishment.")}
            </span>
          </div>
          <Link
            href="/inventory"
            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:text-amber-950 whitespace-nowrap"
          >
            
            {tr("Review Inventory")} <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title={tr("Total Projects")}
          value={k.totalProjects}
          subtitle={`${k.activeProjects} active · ${k.completedProjects} completed · ${k.planningProjects} planning`}
          icon={<Building2 className="h-5 w-5" />}
          tone="amber"
        />
        <KpiCard
          title={tr("Total Workers")}
          value={k.totalWorkers}
          subtitle={`${k.activeWorkers} active staff · ${k.dayLaborWorkers} day labor`}
          icon={<Users className="h-5 w-5" />}
          tone="sky"
        />
        <KpiCard
          title={tr("Today's Attendance")}
          value={`${k.attendanceRate}%`}
          subtitle={`${k.presentToday} present · ${k.lateToday} late · ${k.absentToday} absent · ${k.overtimeToday}h OT`}
          icon={<CalendarCheck2 className="h-5 w-5" />}
          tone="emerald"
        />
        <KpiCard
          title={tr("Total Expenses")}
          value={formatCompactCurrency(k.totalExpenses, sym)}
          subtitle={`${budgetUtilPct}% of ${formatCompactCurrency(k.totalBudget, sym)} budget · ${formatCompactCurrency(k.outstandingBalance, sym)} due`}
          icon={<Wallet className="h-5 w-5" />}
          tone="slate"
        />
      </div>

      {/* Secondary Operational KPI Row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <KpiCard
          title={tr("Available Materials")}
          value={`${k.availableMaterialsCount} / ${k.totalMaterials} SKUs`}
          subtitle={`Stock value ${formatCompactCurrency(k.totalStockValue, sym)} · ${k.lowStockCount} low-stock alerts`}
          icon={<Package className="h-5 w-5" />}
          tone={k.lowStockCount > 0 ? "rose" : "emerald"}
        />
        <KpiCard
          title={tr("Avg. Project Progress")}
          value={`${k.avgProgress}%`}
          subtitle={`${k.openPOs} open purchase orders · ${k.totalSuppliers} suppliers`}
          icon={<TrendingUp className="h-5 w-5" />}
          tone="amber"
        />
        <KpiCard
          title={tr("Equipment Fleet")}
          value={`${k.availableEquipment} Available`}
          subtitle={`${k.allocatedEquipment} on site · ${k.maintenanceEquipment} in maintenance (${k.totalEquipment} total)`}
          icon={<Wrench className="h-5 w-5" />}
          tone="slate"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                
                {tr("Project Budget vs. Actual Expenses")}
              </h2>
              <p className="text-xs text-slate-500">
                
                {tr("Approved contract budget compared to recorded cumulative costs")}
              </p>
            </div>
            {can("finance", "read") && (
              <Link
                href="/finance"
                className="text-xs font-semibold text-amber-700 hover:underline"
              >
                
                {tr("View Finance")}
              </Link>
            )}
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.projectBudgetChart}
                margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={{ stroke: "#CBD5E1" }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(v, sym)}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0), sym)}
                  contentStyle={{
                    borderRadius: "0.75rem",
                    border: "1px solid #E2E8F0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="budget" name="Budget" fill="#0F172A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="spent" name="Expenses" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                
                {tr("7-Day Attendance Overview")}
              </h2>
              <p className="text-xs text-slate-500">
                
                {tr("Daily workforce status across permanent & day labor")}
              </p>
            </div>
            {can("attendance", "read") && (
              <Link
                href="/attendance"
                className="text-xs font-semibold text-amber-700 hover:underline"
              >
                
                {tr("Full Sheet")}
              </Link>
            )}
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.attendanceChart}
                margin={{ top: 8, right: 8, left: -16, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={{ stroke: "#CBD5E1" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "0.75rem",
                    border: "1px solid #E2E8F0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="present" name="Present" stackId="a" fill="#059669" />
                <Bar dataKey="late" name="Late" stackId="a" fill="#F59E0B" />
                <Bar
                  dataKey="absent"
                  name="Absent"
                  stackId="a"
                  fill="#E11D48"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Project Progress + Expense Breakdown */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs xl:col-span-8 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                
                {tr("Project Progress Tracker")}
              </h2>
              <p className="text-xs text-slate-500">
                
                {tr("Completion percentage, target deadlines, and budget spend")}
              </p>
            </div>
            {can("projects", "read") && (
              <Link
                href="/projects"
                className="text-xs font-semibold text-amber-700 hover:underline"
              >
                
                {tr("All Projects →")}
              </Link>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {data.projects.slice(0, 5).map((proj) => (
              <div
                key={proj.id}
                className="flex flex-col gap-3 px-5 py-3.5 hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between transition"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <img
                    src={projectImageSrc(proj.imageUrl)}
                    alt={proj.name}
                    className="h-12 w-16 shrink-0 rounded-lg object-cover border border-slate-200"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {proj.name}
                      </p>
                      <StatusBadge status={proj.status} />
                    </div>
                    <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 truncate">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {proj.location}
                      </span>
                      <span>·</span>
                      <span>{tr("PM:")} {proj.managerName}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 sm:w-64 shrink-0">
                  <div className="flex-1">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600 tabular-nums">
                        {formatCompactCurrency(proj.spentNum, sym)} /{" "}
                        {formatCompactCurrency(proj.budgetNum, sym)}
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {proj.progress}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          proj.progress === 100 ? "bg-emerald-500" : "bg-amber-500"
                        }`}
                        style={{ width: `${proj.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-4">
          <h2 className="text-sm font-bold text-slate-900">
            
            {tr("Expenses by Cost Category")}
          </h2>
          <p className="text-xs text-slate-500">
            
            {tr("Distribution of recorded construction costs")}
          </p>
          <div className="mt-2 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.expenseCategoryChart}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {data.expenseCategoryChart.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0), sym)}
                  contentStyle={{
                    borderRadius: "0.75rem",
                    border: "1px solid #E2E8F0",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-2">
            {data.expenseCategoryChart.map((item, idx) => (
              <div
                key={item.name}
                className="flex items-center justify-between text-xs"
              >
                <span className="flex items-center gap-2 text-slate-600">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor: PIE_COLORS[idx % PIE_COLORS.length],
                    }}
                  />
                  {item.name}
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCompactCurrency(item.value, sym)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Low Stock Alerts & Upcoming Site Tasks */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-bold text-slate-900">
              
              {tr("Low-Stock Material Alerts")}
            </h2>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 border border-amber-200 tabular-nums">
              {data.lowStockMaterials.length}  {tr("items")}
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {data.lowStockMaterials.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-slate-500">
                
                {tr("All registered materials are above minimum stock levels.")}
              </p>
            ) : (
              data.lowStockMaterials.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {m.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {m.sku} · {m.warehouseLocation || "Main Yard"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-rose-600 tabular-nums">
                      {formatNumber(m.currentStock)} {m.unit}
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      
                      {tr("Min:")} {formatNumber(m.minStockLevel)} {m.unit}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-bold text-slate-900">
              
              {tr("Priority Project Tasks")}
            </h2>
            {can("projects", "read") && (
              <Link
                href="/projects"
                className="text-xs font-semibold text-amber-700 hover:underline"
              >
                
                {tr("Manage Tasks →")}
              </Link>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentTasks.slice(0, 5).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 px-5 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {t.title}
                  </p>
                  <p className="flex items-center gap-2 text-xs text-slate-500 truncate">
                    <span>{t.projectName}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {formatDate(t.dueDate)}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge status={t.priority} />
                  <StatusBadge status={t.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
