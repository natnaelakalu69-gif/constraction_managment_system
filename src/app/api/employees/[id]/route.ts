import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { employees } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt } from "@/lib/format";

const updateEmpSchema = z.object({
  fullName: z.string().trim().min(2).max(140).optional(),
  departmentId: z.coerce.number().int().positive().nullable().optional(),
  projectId: z.coerce.number().int().positive().nullable().optional(),
  jobPosition: z.string().trim().min(2).max(120).optional(),
  employmentType: z.enum(["Permanent", "Contract", "Day Labor"]).optional(),
  status: z.enum(["Active", "On Leave", "Terminated"]).optional(),
  phone: z.string().trim().max(50).optional(),
  email: z.string().trim().max(150).optional(),
  address: z.string().trim().max(250).optional(),
  monthlySalary: z.coerce.number().min(0).optional(),
  dailyRate: z.coerce.number().min(0).optional(),
  hireDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("employees", "write");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const empId = parsePositiveInt(id);
  if (!empId) return NextResponse.json({ error: "Invalid employee ID" }, { status: 400 });

  try {
    const body = await req.json();
    const parsed = updateEmpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid employee update" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const patch: Partial<typeof employees.$inferInsert> = {};
    if (d.fullName !== undefined) patch.fullName = d.fullName;
    if (d.departmentId !== undefined) patch.departmentId = d.departmentId;
    if (d.projectId !== undefined) patch.projectId = d.projectId;
    if (d.jobPosition !== undefined) patch.jobPosition = d.jobPosition;
    if (d.employmentType !== undefined) patch.employmentType = d.employmentType;
    if (d.status !== undefined) patch.status = d.status;
    if (d.phone !== undefined) patch.phone = d.phone;
    if (d.email !== undefined) patch.email = d.email;
    if (d.address !== undefined) patch.address = d.address;
    if (d.monthlySalary !== undefined) patch.monthlySalary = d.monthlySalary.toFixed(2);
    if (d.dailyRate !== undefined) patch.dailyRate = d.dailyRate.toFixed(2);
    if (d.hireDate !== undefined) patch.hireDate = d.hireDate;

    const [updated] = await db
      .update(employees)
      .set(patch)
      .where(eq(employees.id, empId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }
    return NextResponse.json({ employee: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update employee");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("employees", "delete");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const empId = parsePositiveInt(id);
  if (!empId) return NextResponse.json({ error: "Invalid employee ID" }, { status: 400 });

  try {
    await db.delete(employees).where(eq(employees.id, empId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete employee");
  }
}
