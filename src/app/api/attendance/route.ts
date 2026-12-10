import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { attendance, departments, employees, projects } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { currentYearMonth, todayIsoDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const singleRecordSchema = z.object({
  employeeId: z.coerce.number().int().positive(),
  projectId: z.coerce.number().int().positive().nullable().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["Present", "Absent", "Late", "Half Day"]),
  checkIn: z.string().trim().max(10).optional().default(""),
  checkOut: z.string().trim().max(10).optional().default(""),
  overtimeHours: z.coerce.number().min(0).max(16).default(0),
  notes: z.string().trim().max(300).optional().default(""),
});

const batchSchema = z.object({
  records: z.array(singleRecordSchema).min(1),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission("attendance", "read");
  if (auth.error) return auth.error;

  try {
    const dateParam = req.nextUrl.searchParams.get("date");
    const monthParam = req.nextUrl.searchParams.get("month");
    const targetDate =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayIsoDate();
    const targetMonth =
      monthParam && /^\d{4}-\d{2}$/.test(monthParam)
        ? monthParam
        : targetDate.slice(0, 7) || currentYearMonth();

    const [empRows, dayAttRows, monthAttRows, projRows] = await Promise.all([
      db
        .select({
          id: employees.id,
          workerId: employees.workerId,
          fullName: employees.fullName,
          jobPosition: employees.jobPosition,
          employmentType: employees.employmentType,
          employeeStatus: employees.status,
          projectId: employees.projectId,
          projectName: projects.name,
          departmentName: departments.name,
          dailyRate: employees.dailyRate,
        })
        .from(employees)
        .leftJoin(projects, eq(employees.projectId, projects.id))
        .leftJoin(departments, eq(employees.departmentId, departments.id))
        .orderBy(employees.workerId),
      db.select().from(attendance).where(eq(attendance.date, targetDate)),
      db
        .select()
        .from(attendance)
        .where(sql`to_char(${attendance.date}, 'YYYY-MM') = ${targetMonth}`),
      db
        .select({ id: projects.id, name: projects.name, code: projects.code })
        .from(projects)
        .orderBy(projects.name),
    ]);

    const dayMap = new Map(dayAttRows.map((r) => [r.employeeId, r]));

    const dailySheet = empRows.map((emp) => {
      const rec = dayMap.get(emp.id);
      return {
        employeeId: emp.id,
        workerId: emp.workerId,
        fullName: emp.fullName,
        jobPosition: emp.jobPosition,
        employmentType: emp.employmentType,
        isDayLabor: emp.employmentType === "Day Labor",
        departmentName: emp.departmentName ?? "General",
        projectId: rec?.projectId ?? emp.projectId,
        projectName: emp.projectName ?? "Unassigned",
        dailyRate: Number(emp.dailyRate || 0),
        date: targetDate,
        recorded: Boolean(rec),
        status: rec?.status ?? "Unmarked",
        checkIn: rec?.checkIn ?? (rec ? "" : "07:30"),
        checkOut: rec?.checkOut ?? (rec ? "" : "16:30"),
        overtimeHours: Number(rec?.overtimeHours ?? 0),
        notes: rec?.notes ?? "",
      };
    });

    const monthlySummary = empRows.map((emp) => {
      const rows = monthAttRows.filter((r) => r.employeeId === emp.id);
      const present = rows.filter((r) => r.status === "Present").length;
      const late = rows.filter((r) => r.status === "Late").length;
      const halfDay = rows.filter((r) => r.status === "Half Day").length;
      const absent = rows.filter((r) => r.status === "Absent").length;
      const overtimeHours = rows.reduce(
        (sum, r) => sum + Number(r.overtimeHours || 0),
        0
      );
      const totalLogged = rows.length;
      const rate =
        totalLogged > 0
          ? Math.round(((present + late + halfDay * 0.5) / totalLogged) * 100)
          : 0;
      return {
        employeeId: emp.id,
        workerId: emp.workerId,
        fullName: emp.fullName,
        departmentName: emp.departmentName ?? "General",
        employmentType: emp.employmentType,
        projectName: emp.projectName ?? "Unassigned",
        present,
        late,
        halfDay,
        absent,
        totalLogged,
        overtimeHours: Number(overtimeHours.toFixed(1)),
        attendanceRate: rate,
      };
    });

    return NextResponse.json({
      date: targetDate,
      month: targetMonth,
      dailySheet,
      monthlySummary,
      projects: projRows,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load attendance");
  }
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission("attendance", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const listToSave = Array.isArray(body?.records) ? body : { records: [body] };
    const parsed = batchSchema.safeParse(listToSave);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid attendance data" },
        { status: 400 }
      );
    }

    const empList = await db
      .select({
        id: employees.id,
        employmentType: employees.employmentType,
        projectId: employees.projectId,
      })
      .from(employees);
    const empMap = new Map(empList.map((e) => [e.id, e]));

    await db.transaction(async (tx) => {
      for (const r of parsed.data.records) {
        const emp = empMap.get(r.employeeId);
        if (!emp) continue;
        const isDayLabor = emp.employmentType === "Day Labor";
        const projectId = r.projectId ?? emp.projectId ?? null;
        const checkIn = r.status === "Absent" ? "" : r.checkIn || "07:30";
        const checkOut = r.status === "Absent" ? "" : r.checkOut || "16:30";
        const ot = r.status === "Absent" ? "0.00" : r.overtimeHours.toFixed(2);

        await tx
          .insert(attendance)
          .values({
            employeeId: r.employeeId,
            projectId,
            date: r.date,
            status: r.status,
            checkIn,
            checkOut,
            overtimeHours: ot,
            isDayLabor,
            notes: r.notes,
          })
          .onConflictDoUpdate({
            target: [attendance.employeeId, attendance.date],
            set: {
              projectId,
              status: r.status,
              checkIn,
              checkOut,
              overtimeHours: ot,
              isDayLabor,
              notes: r.notes,
            },
          });
      }
    });

    return NextResponse.json({ ok: true, count: parsed.data.records.length });
  } catch (error) {
    return handleApiError(error, "Failed to save attendance");
  }
}
