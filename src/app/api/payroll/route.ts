import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { attendance, companySettings, employees, payrollRecords } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { currentYearMonth, todayIsoDate } from "@/lib/format";

const generateSchema = z.object({
  action: z.enum(["generate", "updateStatus"]),
  periodMonth: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  id: z.coerce.number().int().positive().optional(),
  status: z.enum(["Draft", "Approved", "Paid"]).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requirePermission("finance", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = generateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payroll action" }, { status: 400 });
    }

    const d = parsed.data;
    if (d.action === "updateStatus" && d.id && d.status) {
      const [updated] = await db
        .update(payrollRecords)
        .set({
          status: d.status,
          paidDate: d.status === "Paid" ? todayIsoDate() : null,
        })
        .where(eq(payrollRecords.id, d.id))
        .returning();
      return NextResponse.json({ record: updated });
    }

    const month = d.periodMonth ?? currentYearMonth();
    const [allEmployees, monthAtt, settingsRows] = await Promise.all([
      db.select().from(employees),
      db
        .select()
        .from(attendance)
        .where(sql`to_char(${attendance.date}, 'YYYY-MM') = ${month}`),
      db.select().from(companySettings).limit(1),
    ]);

    const otMultiplier = Number(settingsRows[0]?.overtimeMultiplier ?? 1.5);
    const stdHours = Number(settingsRows[0]?.standardWorkHours ?? 8);

    await db.transaction(async (tx) => {
      for (const emp of allEmployees) {
        if (emp.status === "Terminated") continue;
        const rows = monthAtt.filter((a) => a.employeeId === emp.id);
        const daysPresent = rows.filter(
          (a) => a.status === "Present" || a.status === "Late"
        ).length;
        const halfDays = rows.filter((a) => a.status === "Half Day").length;
        const daysLate = rows.filter((a) => a.status === "Late").length;
        const otHours = rows.reduce((s, a) => s + Number(a.overtimeHours || 0), 0);

        const isDay = emp.employmentType === "Day Labor";
        const dailyRate = Number(emp.dailyRate || 0);
        const monthlySalary = Number(emp.monthlySalary || 0);
        const effectiveDays = daysPresent + halfDays * 0.5;
        const basePay = isDay ? dailyRate * effectiveDays : monthlySalary;
        const hourlyRate = isDay
          ? dailyRate / stdHours
          : monthlySalary / (22 * stdHours);
        const overtimePay = hourlyRate * otMultiplier * otHours;
        const deductions = basePay * 0.08 + daysLate * 15;
        const netPay = Math.max(0, basePay + overtimePay - deductions);

        await tx
          .insert(payrollRecords)
          .values({
            employeeId: emp.id,
            periodMonth: month,
            daysPresent: Math.round(effectiveDays),
            daysLate,
            overtimeHours: otHours.toFixed(2),
            basePay: basePay.toFixed(2),
            overtimePay: overtimePay.toFixed(2),
            deductions: deductions.toFixed(2),
            netPay: netPay.toFixed(2),
            status: "Draft",
          })
          .onConflictDoUpdate({
            target: [payrollRecords.employeeId, payrollRecords.periodMonth],
            set: {
              daysPresent: Math.round(effectiveDays),
              daysLate,
              overtimeHours: otHours.toFixed(2),
              basePay: basePay.toFixed(2),
              overtimePay: overtimePay.toFixed(2),
              deductions: deductions.toFixed(2),
              netPay: netPay.toFixed(2),
            },
          });
      }
    });

    return NextResponse.json({ ok: true, periodMonth: month });
  } catch (error) {
    return handleApiError(error, "Failed to run payroll calculation");
  }
}
