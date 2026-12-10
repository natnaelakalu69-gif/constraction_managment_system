import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { departments, employees, projects } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { generateCode, handleApiError } from "@/lib/api-helpers";
import { todayIsoDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const empSchema = z.object({
  workerId: z.string().trim().max(40).optional(),
  fullName: z.string().trim().min(2, "Full name is required").max(140),
  departmentId: z.coerce.number().int().positive().nullable().optional(),
  projectId: z.coerce.number().int().positive().nullable().optional(),
  jobPosition: z.string().trim().min(2, "Job position is required").max(120),
  employmentType: z.enum(["Permanent", "Contract", "Day Labor"]).default("Permanent"),
  status: z.enum(["Active", "On Leave", "Terminated"]).default("Active"),
  phone: z.string().trim().max(50).optional().default(""),
  email: z.string().trim().max(150).optional().default(""),
  address: z.string().trim().max(250).optional().default(""),
  monthlySalary: z.coerce.number().min(0).default(0),
  dailyRate: z.coerce.number().min(0).default(0),
  hireDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function GET() {
  const auth = await requirePermission("employees", "read");
  if (auth.error) return auth.error;

  try {
    const [empRows, deptRows, projRows] = await Promise.all([
      db
        .select({
          id: employees.id,
          workerId: employees.workerId,
          fullName: employees.fullName,
          departmentId: employees.departmentId,
          departmentName: departments.name,
          projectId: employees.projectId,
          projectName: projects.name,
          jobPosition: employees.jobPosition,
          employmentType: employees.employmentType,
          status: employees.status,
          phone: employees.phone,
          email: employees.email,
          address: employees.address,
          monthlySalary: employees.monthlySalary,
          dailyRate: employees.dailyRate,
          hireDate: employees.hireDate,
          createdAt: employees.createdAt,
        })
        .from(employees)
        .leftJoin(departments, eq(employees.departmentId, departments.id))
        .leftJoin(projects, eq(employees.projectId, projects.id))
        .orderBy(desc(employees.id)),
      db.select().from(departments).orderBy(departments.name),
      db
        .select({ id: projects.id, name: projects.name, code: projects.code })
        .from(projects)
        .orderBy(projects.name),
    ]);

    const deptsWithCount = deptRows.map((d) => ({
      ...d,
      workerCount: empRows.filter((e) => e.departmentId === d.id).length,
    }));

    return NextResponse.json({
      employees: empRows,
      departments: deptsWithCount,
      projects: projRows,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load employees");
  }
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission("employees", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = empSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid employee data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const workerId =
      d.workerId && d.workerId.length > 0 ? d.workerId.toUpperCase() : generateCode("WRK");

    const [created] = await db
      .insert(employees)
      .values({
        workerId,
        fullName: d.fullName,
        departmentId: d.departmentId ?? null,
        projectId: d.projectId ?? null,
        jobPosition: d.jobPosition,
        employmentType: d.employmentType,
        status: d.status,
        phone: d.phone,
        email: d.email,
        address: d.address,
        monthlySalary: d.monthlySalary.toFixed(2),
        dailyRate: d.dailyRate.toFixed(2),
        hireDate: d.hireDate ?? todayIsoDate(),
      })
      .returning();

    return NextResponse.json({ employee: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to register employee");
  }
}
