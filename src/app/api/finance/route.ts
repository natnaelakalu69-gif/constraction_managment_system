import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  companySettings,
  departments,
  employees,
  expenses,
  payments,
  payrollRecords,
  projects,
} from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { currentYearMonth } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requirePermission("finance", "read");
  if (auth.error) return auth.error;

  try {
    const monthParam = req.nextUrl.searchParams.get("month");
    const periodMonth =
      monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentYearMonth();

    const [projRows, expRows, payRows, payrollRows, settingsRows] = await Promise.all([
      db.select().from(projects).orderBy(projects.name),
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
          receiptRef: expenses.receiptRef,
        })
        .from(expenses)
        .leftJoin(projects, eq(expenses.projectId, projects.id))
        .orderBy(desc(expenses.expenseDate), desc(expenses.id)),
      db
        .select({
          id: payments.id,
          paymentNo: payments.paymentNo,
          projectId: payments.projectId,
          projectName: projects.name,
          expenseId: payments.expenseId,
          direction: payments.direction,
          partyName: payments.partyName,
          amount: payments.amount,
          paymentMethod: payments.paymentMethod,
          referenceNo: payments.referenceNo,
          paymentDate: payments.paymentDate,
          status: payments.status,
          notes: payments.notes,
        })
        .from(payments)
        .leftJoin(projects, eq(payments.projectId, projects.id))
        .orderBy(desc(payments.paymentDate), desc(payments.id)),
      db
        .select({
          id: payrollRecords.id,
          employeeId: payrollRecords.employeeId,
          workerId: employees.workerId,
          fullName: employees.fullName,
          employmentType: employees.employmentType,
          jobPosition: employees.jobPosition,
          departmentName: departments.name,
          periodMonth: payrollRecords.periodMonth,
          daysPresent: payrollRecords.daysPresent,
          daysLate: payrollRecords.daysLate,
          overtimeHours: payrollRecords.overtimeHours,
          basePay: payrollRecords.basePay,
          overtimePay: payrollRecords.overtimePay,
          deductions: payrollRecords.deductions,
          netPay: payrollRecords.netPay,
          status: payrollRecords.status,
          paidDate: payrollRecords.paidDate,
        })
        .from(payrollRecords)
        .innerJoin(employees, eq(payrollRecords.employeeId, employees.id))
        .leftJoin(departments, eq(employees.departmentId, departments.id))
        .where(eq(payrollRecords.periodMonth, periodMonth))
        .orderBy(employees.workerId),
      db.select().from(companySettings).limit(1),
    ]);

    const projectBudgets = projRows.map((p) => {
      const pExp = expRows.filter((e) => e.projectId === p.id);
      const totalSpent = pExp.reduce((s, e) => s + Number(e.amount || 0), 0);
      const totalPaid = pExp.reduce((s, e) => s + Number(e.paidAmount || 0), 0);
      const materialCost = pExp
        .filter((e) => e.category === "Material")
        .reduce((s, e) => s + Number(e.amount || 0), 0);
      const laborCost = pExp
        .filter((e) => e.category === "Labor")
        .reduce((s, e) => s + Number(e.amount || 0), 0);
      const budget = Number(p.budget || 0);
      const incoming = payRows
        .filter(
          (pay) =>
            pay.projectId === p.id &&
            pay.direction === "Incoming" &&
            pay.status === "Completed"
        )
        .reduce((s, pay) => s + Number(pay.amount || 0), 0);

      return {
        id: p.id,
        code: p.code,
        name: p.name,
        status: p.status,
        progress: p.progress,
        budget,
        totalSpent: Number(totalSpent.toFixed(2)),
        totalPaid: Number(totalPaid.toFixed(2)),
        outstanding: Number(Math.max(0, totalSpent - totalPaid).toFixed(2)),
        remainingBudget: Number((budget - totalSpent).toFixed(2)),
        utilizationPct: budget > 0 ? Math.round((totalSpent / budget) * 100) : 0,
        materialCost: Number(materialCost.toFixed(2)),
        laborCost: Number(laborCost.toFixed(2)),
        clientReceived: Number(incoming.toFixed(2)),
      };
    });

    return NextResponse.json({
      periodMonth,
      projectBudgets,
      expenses: expRows,
      payments: payRows,
      payroll: payrollRows,
      projects: projRows.map((p) => ({ id: p.id, name: p.name, code: p.code })),
      overtimeMultiplier: Number(settingsRows[0]?.overtimeMultiplier ?? 1.5),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load financial data");
  }
}
