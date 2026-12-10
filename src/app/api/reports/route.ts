import { NextRequest, NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  attendance,
  departments,
  employees,
  expenses,
  materials,
  projectReports,
  projects,
} from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { generateCode, handleApiError } from "@/lib/api-helpers";
import { currentYearMonth } from "@/lib/format";

export const dynamic = "force-dynamic";

const createReportSchema = z.object({
  title: z.string().trim().min(3, "Report title is required").max(180),
  reportType: z.enum(["Project", "Inventory", "Attendance", "Financial", "Worker"]),
  projectId: z.coerce.number().int().positive().nullable().optional(),
  periodLabel: z.string().trim().min(2).max(60).optional(),
  summary: z.string().trim().max(1000).optional().default(""),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission("reports", "read");
  if (auth.error) return auth.error;

  try {
    const month =
      req.nextUrl.searchParams.get("month") &&
      /^\d{4}-\d{2}$/.test(req.nextUrl.searchParams.get("month")!)
        ? req.nextUrl.searchParams.get("month")!
        : currentYearMonth();

    const [savedReports, allProjects, allMaterials, allEmployees, allExpenses, monthAtt] =
      await Promise.all([
        db
          .select({
            id: projectReports.id,
            reportCode: projectReports.reportCode,
            title: projectReports.title,
            reportType: projectReports.reportType,
            projectId: projectReports.projectId,
            projectName: projects.name,
            periodLabel: projectReports.periodLabel,
            summary: projectReports.summary,
            metricsJson: projectReports.metricsJson,
            generatedBy: projectReports.generatedBy,
            createdAt: projectReports.createdAt,
          })
          .from(projectReports)
          .leftJoin(projects, eq(projectReports.projectId, projects.id))
          .orderBy(desc(projectReports.createdAt)),
        db.select().from(projects).orderBy(projects.code),
        db.select().from(materials).orderBy(materials.sku),
        db
          .select({
            id: employees.id,
            workerId: employees.workerId,
            fullName: employees.fullName,
            departmentName: departments.name,
            projectName: projects.name,
            jobPosition: employees.jobPosition,
            employmentType: employees.employmentType,
            status: employees.status,
            monthlySalary: employees.monthlySalary,
            dailyRate: employees.dailyRate,
            phone: employees.phone,
          })
          .from(employees)
          .leftJoin(departments, eq(employees.departmentId, departments.id))
          .leftJoin(projects, eq(employees.projectId, projects.id))
          .orderBy(employees.workerId),
        db
          .select({
            id: expenses.id,
            expenseNo: expenses.expenseNo,
            projectId: expenses.projectId,
            projectName: projects.name,
            category: expenses.category,
            description: expenses.description,
            vendorName: expenses.vendorName,
            amount: expenses.amount,
            paidAmount: expenses.paidAmount,
            expenseDate: expenses.expenseDate,
            status: expenses.status,
          })
          .from(expenses)
          .leftJoin(projects, eq(expenses.projectId, projects.id))
          .orderBy(desc(expenses.expenseDate)),
        db
          .select()
          .from(attendance)
          .where(sql`to_char(${attendance.date}, 'YYYY-MM') = ${month}`),
      ]);

    const projectReportRows = allProjects.map((p) => {
      const spent = allExpenses
        .filter((e) => e.projectId === p.id)
        .reduce((s, e) => s + Number(e.amount || 0), 0);
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        location: p.location,
        managerName: p.managerName,
        status: p.status,
        progress: p.progress,
        startDate: p.startDate,
        completionDate: p.completionDate,
        budget: Number(p.budget),
        spent,
        balance: Number(p.budget) - spent,
      };
    });

    const attendanceSummary = allEmployees.map((emp) => {
      const rows = monthAtt.filter((a) => a.employeeId === emp.id);
      const present = rows.filter((a) => a.status === "Present").length;
      const late = rows.filter((a) => a.status === "Late").length;
      const absent = rows.filter((a) => a.status === "Absent").length;
      const ot = rows.reduce((s, a) => s + Number(a.overtimeHours || 0), 0);
      return {
        workerId: emp.workerId,
        fullName: emp.fullName,
        employmentType: emp.employmentType,
        departmentName: emp.departmentName ?? "General",
        present,
        late,
        absent,
        overtimeHours: Number(ot.toFixed(1)),
      };
    });

    return NextResponse.json({
      month,
      savedReports,
      projects: projectReportRows,
      materials: allMaterials.map((m) => ({
        ...m,
        currentStockNum: Number(m.currentStock),
        minStockNum: Number(m.minStockLevel),
        unitCostNum: Number(m.unitCost),
        stockValue: Number((Number(m.currentStock) * Number(m.unitCost)).toFixed(2)),
        stockStatus:
          Number(m.currentStock) === 0
            ? "Out of Stock"
            : Number(m.currentStock) <= Number(m.minStockLevel)
            ? "Low Stock"
            : "In Stock",
      })),
      workers: allEmployees,
      financials: allExpenses,
      attendance: attendanceSummary,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load reports");
  }
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission("reports", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = createReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid report payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [created] = await db
      .insert(projectReports)
      .values({
        reportCode: generateCode("RPT"),
        title: d.title,
        reportType: d.reportType,
        projectId: d.projectId ?? null,
        periodLabel: d.periodLabel || currentYearMonth(),
        summary: d.summary || `Generated ${d.reportType} snapshot report.`,
        metricsJson: { type: d.reportType, period: d.periodLabel || currentYearMonth() },
        generatedBy: auth.user.name,
      })
      .returning();

    return NextResponse.json({ report: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to save report");
  }
}
