"use client";
import { tr } from "@/lib/i18n";

import React, { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck2,
  UserCheck,
  UserX,
  Clock,
  CheckCheck,
  Download,
} from "lucide-react";
import { useSession } from "@/components/AppShell";
import {
  AccessDenied,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  ToastBanner,
  btnPrimary,
  btnSecondary,
  inputCls,
} from "@/components/ui";
import { currentYearMonth, todayIsoDate } from "@/lib/format";

interface DailyRow {
  employeeId: number;
  workerId: string;
  fullName: string;
  jobPosition: string;
  employmentType: string;
  isDayLabor: boolean;
  departmentName: string;
  projectId: number | null;
  projectName: string;
  date: string;
  recorded: boolean;
  status: string;
  checkIn: string;
  checkOut: string;
  overtimeHours: number;
  notes: string;
}

interface MonthlyRow {
  employeeId: number;
  workerId: string;
  fullName: string;
  departmentName: string;
  employmentType: string;
  projectName: string;
  present: number;
  late: number;
  halfDay: number;
  absent: number;
  totalLogged: number;
  overtimeHours: number;
  attendanceRate: number;
}

export default function AttendancePage() {
  const { can } = useSession();
  const canRead = can("attendance", "read");
  const canWrite = can("attendance", "write");

  const [tab, setTab] = useState<"daily" | "monthly">("daily");
  const [date, setDate] = useState(todayIsoDate());
  const [month, setMonth] = useState(currentYearMonth());
  const [dailySheet, setDailySheet] = useState<DailyRow[]>([]);
  const [monthlySummary, setMonthlySummary] = useState<MonthlyRow[]>([]);
  const [dayLaborOnly, setDayLaborOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
      const res = await fetch(
        `/api/attendance?date=${encodeURIComponent(date)}&month=${encodeURIComponent(month)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load attendance");
      setDailySheet(data.dailySheet ?? []);
      setMonthlySummary(data.monthlySummary ?? []);
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setLoading(false);
    }
  }, [canRead, date, month]);

  useEffect(() => {
    queueMicrotask(() => void loadData());
  }, [loadData]);

  if (!canRead) return <AccessDenied moduleName="Attendance Management" />;
  if (loading) return <LoadingSkeleton />;

  async function saveSingleRow(row: DailyRow, overrides: Partial<DailyRow>) {
    if (!canWrite) return;
    const merged = { ...row, ...overrides };
    const status =
      merged.status === "Unmarked" ? "Present" : merged.status;
    setDailySheet((prev) =>
      prev.map((r) =>
        r.employeeId === row.employeeId
          ? { ...merged, status, recorded: true }
          : r
      )
    );

    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: row.employeeId,
        projectId: row.projectId,
        date,
        status,
        checkIn: merged.checkIn,
        checkOut: merged.checkOut,
        overtimeHours: Number(merged.overtimeHours || 0),
        notes: merged.notes,
      }),
    });
    if (!res.ok) {
      const d = await res.json();
      setToast({ type: "error", message: d.error || "Failed to save" });
      await loadData();
    } else {
      setToast({
        type: "success",
        message: `Saved ${row.fullName} as ${status}.`,
      });
    }
  }

  async function markAllPresent() {
    setSaving(true);
    try {
      const target = dailySheet.filter(
        (r) => (!dayLaborOnly || r.isDayLabor) && r.status === "Unmarked"
      );
      const list = target.length > 0 ? target : dailySheet.filter((r) => !dayLaborOnly || r.isDayLabor);
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          records: list.map((r) => ({
            employeeId: r.employeeId,
            projectId: r.projectId,
            date,
            status: "Present",
            checkIn: "07:30",
            checkOut: "16:30",
            overtimeHours: r.overtimeHours || 0,
            notes: r.notes || "",
          })),
        }),
      });
      if (!res.ok) throw new Error("Bulk save failed");
      setToast({
        type: "success",
        message: `Marked ${list.length} workers present for ${date}.`,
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

  const visibleDaily = dayLaborOnly
    ? dailySheet.filter((r) => r.isDayLabor)
    : dailySheet;
  const presentCount = visibleDaily.filter((r) => r.status === "Present").length;
  const lateCount = visibleDaily.filter((r) => r.status === "Late").length;
  const absentCount = visibleDaily.filter((r) => r.status === "Absent").length;
  const totalOt = visibleDaily.reduce((s, r) => s + Number(r.overtimeHours || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Attendance Management")}
        subtitle={tr("Track daily check-ins, late arrivals, absences, overtime hours, and day-labor sheets.")}
        actions={
          <>
            <a
              href={`/api/reports/export?type=attendance&format=xlsx&month=${month}`}
              className={btnSecondary}
            >
              <Download className="h-4 w-4 text-emerald-600" />
              
              {tr("Export Monthly Excel")}
            </a>
            {canWrite && tab === "daily" && (
              <button
                type="button"
                disabled={saving}
                onClick={markAllPresent}
                className={btnPrimary}
              >
                <CheckCheck className="h-4 w-4" />
                {saving ? "Saving..." : "Mark Unmarked Present"}
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title={tr("Present")}
          value={presentCount}
          subtitle={`Out of ${visibleDaily.length} listed workers`}
          icon={<UserCheck className="h-5 w-5" />}
          tone="emerald"
        />
        <KpiCard
          title={tr("Late Arrivals")}
          value={lateCount}
          subtitle={`Date: ${date}`}
          icon={<Clock className="h-5 w-5" />}
          tone="amber"
        />
        <KpiCard
          title={tr("Absent")}
          value={absentCount}
          subtitle={tr("Includes approved leave")}
          icon={<UserX className="h-5 w-5" />}
          tone="rose"
        />
        <KpiCard
          title={tr("Overtime Hours")}
          value={`${totalOt.toFixed(1)} hrs`}
          subtitle={tr("Logged for selected date")}
          icon={<CalendarCheck2 className="h-5 w-5" />}
          tone="sky"
        />
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setTab("daily")}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === "daily"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              
              {tr("Daily Attendance Sheet")}
            </button>
            <button
              type="button"
              onClick={() => setTab("monthly")}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === "monthly"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              
              {tr("Monthly Summary Report")}
            </button>
          </div>
          {tab === "daily" && (
            <button
              type="button"
              onClick={() => setDayLaborOnly(!dayLaborOnly)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                dayLaborOnly
                  ? "border-amber-500 bg-amber-50 text-amber-800"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              
              {tr("Day Labor Only")}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {tab === "daily" ? (
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (e.target.value.slice(0, 7)) {
                  setMonth(e.target.value.slice(0, 7));
                }
              }}
              className={`${inputCls} w-44 py-1.5`}
            />
          ) : (
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className={`${inputCls} w-44 py-1.5`}
            />
          )}
        </div>
      </div>

      {tab === "daily" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Worker")}</th>
                <th className="px-4 py-3">{tr("Project")}</th>
                <th className="px-4 py-3">{tr("Type")}</th>
                <th className="px-4 py-3">{tr("Attendance Status")}</th>
                <th className="px-4 py-3">{tr("Check-In / Out")}</th>
                <th className="px-4 py-3 text-right">{tr("Overtime (Hrs)")}</th>
                <th className="px-4 py-3">{tr("Notes")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleDaily.map((r) => (
                <tr key={r.employeeId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{r.fullName}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {r.workerId} · {r.jobPosition}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{r.projectName}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.employmentType} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {canWrite ? (
                      <div className="inline-flex gap-1">
                        {["Present", "Late", "Half Day", "Absent"].map((st) => {
                          const active = r.status === st;
                          const cls = active
                            ? st === "Present"
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : st === "Absent"
                              ? "bg-rose-600 text-white border-rose-600"
                              : "bg-amber-500 text-white border-amber-500"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50";
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => saveSingleRow(r, { status: st })}
                              className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${cls}`}
                            >
                              {st}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <StatusBadge status={r.status} />
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-slate-600 whitespace-nowrap">
                    {r.status === "Absent"
                      ? "—"
                      : `${r.checkIn || "07:30"} – ${r.checkOut || "16:30"}`}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canWrite ? (
                      <input
                        key={`${r.employeeId}-${date}-${r.overtimeHours}`}
                        type="number"
                        min={0}
                        max={12}
                        step={0.5}
                        disabled={r.status === "Absent"}
                        defaultValue={r.overtimeHours}
                        onBlur={(e) => {
                          const val = Number(e.target.value || 0);
                          if (val !== r.overtimeHours) {
                            saveSingleRow(r, { overtimeHours: val });
                          }
                        }}
                        className="w-16 rounded-md border border-slate-300 px-2 py-1 text-right text-xs tabular-nums"
                      />
                    ) : (
                      <span className="font-semibold tabular-nums">
                        {r.overtimeHours}{tr("h")}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {r.notes || "—"}
                  </td>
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
                <th className="px-4 py-3">{tr("Worker")}</th>
                <th className="px-4 py-3">{tr("Department")}</th>
                <th className="px-4 py-3">{tr("Type")}</th>
                <th className="px-4 py-3 text-right">{tr("Present")}</th>
                <th className="px-4 py-3 text-right">{tr("Late")}</th>
                <th className="px-4 py-3 text-right">{tr("Absent")}</th>
                <th className="px-4 py-3 text-right">{tr("Overtime")}</th>
                <th className="px-4 py-3 text-right">{tr("Rate")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthlySummary.map((m) => (
                <tr key={m.employeeId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{m.fullName}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {m.workerId}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{m.departmentName}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={m.employmentType} />
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-700 tabular-nums">
                    {m.present}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-amber-700 tabular-nums">
                    {m.late}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-rose-600 tabular-nums">
                    {m.absent}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {m.overtimeHours}  {tr("hrs")}
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                    {m.attendanceRate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
