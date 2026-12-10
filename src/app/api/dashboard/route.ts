import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  attendance,
  companySettings,
  employees,
  equipment,
  expenses,
  materialRequests,
  materials,
  notifications,
  payments,
  projects,
  projectTasks,
  purchaseOrders,
  suppliers,
} from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { todayIsoDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePermission("dashboard", "read");
  if (auth.error) return auth.error;

  try {
    const today = todayIsoDate();

    const [
      allProjects,
      allEmployees,
      allAttendance,
      allMaterials,
      allExpenses,
      allPayments,
      allEquipment,
      allRequests,
      allTasks,
      allPOs,
      allSuppliers,
      recentNotifications,
      settingsRows,
    ] = await Promise.all([
      db.select().from(projects).orderBy(desc(projects.createdAt)),
      db.select().from(employees),
      db.select().from(attendance),
      db.select().from(materials),
      db.select().from(expenses).orderBy(desc(expenses.expenseDate)),
      db.select().from(payments),
      db.select().from(equipment),
      db
        .select({
          id: materialRequests.id,
          requestNo: materialRequests.requestNo,
          quantity: materialRequests.quantity,
          requestedBy: materialRequests.requestedBy,
          neededByDate: materialRequests.neededByDate,
          priority: materialRequests.priority,
          status: materialRequests.status,
          projectName: projects.name,
          materialName: materials.name,
          unit: materials.unit,
        })
        .from(materialRequests)
        .innerJoin(projects, eq(materialRequests.projectId, projects.id))
        .innerJoin(materials, eq(materialRequests.materialId, materials.id))
        .orderBy(desc(materialRequests.createdAt))
        .limit(8),
      db
        .select({
          id: projectTasks.id,
          title: projectTasks.title,
          assigneeName: projectTasks.assigneeName,
          priority: projectTasks.priority,
          status: projectTasks.status,
          dueDate: projectTasks.dueDate,
          completionPct: projectTasks.completionPct,
          projectName: projects.name,
        })
        .from(projectTasks)
        .innerJoin(projects, eq(projectTasks.projectId, projects.id))
        .orderBy(projectTasks.dueDate)
        .limit(8),
      db.select().from(purchaseOrders),
      db.select().from(suppliers),
      db
        .select()
        .from(notifications)
        .orderBy(desc(notifications.createdAt))
        .limit(8),
      db.select().from(companySettings).limit(1),
    ]);

    const activeProjects = allProjects.filter((p) => p.status === "Active").length;
    const completedProjects = allProjects.filter(
      (p) => p.status === "Completed"
    ).length;
    const planningProjects = allProjects.filter(
      (p) => p.status === "Planning"
    ).length;
    const onHoldProjects = allProjects.filter((p) => p.status === "On Hold").length;
    const avgProgress =
      allProjects.length > 0
        ? Math.round(
            allProjects.reduce((acc, p) => acc + Number(p.progress || 0), 0) /
              allProjects.length
          )
        : 0;

    const totalWorkers = allEmployees.length;
    const activeWorkers = allEmployees.filter((e) => e.status === "Active").length;
    const dayLaborWorkers = allEmployees.filter(
      (e) => e.employmentType === "Day Labor"
    ).length;

    const todayRecords = allAttendance.filter((a) => a.date === today);
    const presentToday = todayRecords.filter((a) => a.status === "Present").length;
    const lateToday = todayRecords.filter((a) => a.status === "Late").length;
    const absentToday = todayRecords.filter((a) => a.status === "Absent").length;
    const halfDayToday = todayRecords.filter((a) => a.status === "Half Day").length;
    const overtimeToday = todayRecords.reduce(
      (sum, a) => sum + Number(a.overtimeHours || 0),
      0
    );
    const attendanceRate =
      totalWorkers > 0
        ? Math.round(((presentToday + lateToday + halfDayToday) / totalWorkers) * 100)
        : 0;

    const lowStockMaterials = allMaterials
      .filter((m) => Number(m.currentStock) <= Number(m.minStockLevel))
      .map((m) => ({
        id: m.id,
        sku: m.sku,
        name: m.name,
        category: m.category,
        unit: m.unit,
        currentStock: Number(m.currentStock),
        minStockLevel: Number(m.minStockLevel),
        warehouseLocation: m.warehouseLocation,
      }));

    const totalStockValue = allMaterials.reduce(
      (sum, m) => sum + Number(m.currentStock) * Number(m.unitCost),
      0
    );
    const availableMaterialsCount = allMaterials.filter(
      (m) => Number(m.currentStock) > 0
    ).length;

    const totalBudget = allProjects.reduce((s, p) => s + Number(p.budget || 0), 0);
    const totalExpenses = allExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const totalPaidExpenses = allExpenses.reduce(
      (s, e) => s + Number(e.paidAmount || 0),
      0
    );
    const outstandingBalance = Math.max(0, totalExpenses - totalPaidExpenses);
    const totalIncoming = allPayments
      .filter((p) => p.direction === "Incoming" && p.status === "Completed")
      .reduce((s, p) => s + Number(p.amount || 0), 0);

    // Budget vs Spent chart per project
    const spentByProject = new Map<number, number>();
    for (const ex of allExpenses) {
      if (ex.projectId) {
        spentByProject.set(
          ex.projectId,
          (spentByProject.get(ex.projectId) ?? 0) + Number(ex.amount || 0)
        );
      }
    }

    const projectBudgetChart = allProjects.map((p) => ({
      name: p.name.length > 18 ? `${p.name.slice(0, 17)}…` : p.name,
      fullName: p.name,
      budget: Math.round(Number(p.budget || 0)),
      spent: Math.round(spentByProject.get(p.id) ?? 0),
      progress: p.progress,
    }));

    // Expense by category chart
    const catMap = new Map<string, number>();
    for (const ex of allExpenses) {
      catMap.set(ex.category, (catMap.get(ex.category) ?? 0) + Number(ex.amount || 0));
    }
    const expenseCategoryChart = Array.from(catMap.entries()).map(([name, value]) => ({
      name,
      value: Math.round(value),
    }));

    // Last 7 days attendance chart
    const attendanceChart: Array<{
      date: string;
      present: number;
      late: number;
      absent: number;
    }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const dayRows = allAttendance.filter((a) => a.date === iso);
      attendanceChart.push({
        date: d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        }),
        present: dayRows.filter((r) => r.status === "Present").length,
        late: dayRows.filter((r) => r.status === "Late").length,
        absent: dayRows.filter((r) => r.status === "Absent").length,
      });
    }

    const projectsWithSpend = allProjects.map((p) => ({
      ...p,
      budgetNum: Number(p.budget || 0),
      spentNum: spentByProject.get(p.id) ?? 0,
    }));

    return NextResponse.json({
      kpis: {
        totalProjects: allProjects.length,
        activeProjects,
        completedProjects,
        planningProjects,
        onHoldProjects,
        avgProgress,
        totalWorkers,
        activeWorkers,
        dayLaborWorkers,
        presentToday,
        lateToday,
        absentToday,
        overtimeToday: Number(overtimeToday.toFixed(1)),
        attendanceRate,
        totalMaterials: allMaterials.length,
        availableMaterialsCount,
        lowStockCount: lowStockMaterials.length,
        totalStockValue: Number(totalStockValue.toFixed(2)),
        totalBudget: Number(totalBudget.toFixed(2)),
        totalExpenses: Number(totalExpenses.toFixed(2)),
        totalPaidExpenses: Number(totalPaidExpenses.toFixed(2)),
        outstandingBalance: Number(outstandingBalance.toFixed(2)),
        totalIncoming: Number(totalIncoming.toFixed(2)),
        totalEquipment: allEquipment.length,
        availableEquipment: allEquipment.filter((e) => e.status === "Available")
          .length,
        allocatedEquipment: allEquipment.filter((e) => e.status === "Allocated")
          .length,
        maintenanceEquipment: allEquipment.filter((e) => e.status === "Maintenance")
          .length,
        openPOs: allPOs.filter(
          (po) => po.status !== "Received" && po.status !== "Cancelled"
        ).length,
        totalSuppliers: allSuppliers.length,
      },
      projectBudgetChart,
      expenseCategoryChart,
      attendanceChart,
      projects: projectsWithSpend,
      lowStockMaterials,
      materialRequests: allRequests,
      recentTasks: allTasks,
      notifications: recentNotifications,
      settings: settingsRows[0] ?? null,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load dashboard metrics");
  }
}
