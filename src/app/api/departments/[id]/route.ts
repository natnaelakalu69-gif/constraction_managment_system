import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { departments } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt } from "@/lib/format";

const updateDeptSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(400).optional(),
  headName: z.string().trim().max(120).optional(),
  location: z.string().trim().max(120).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("employees", "write");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const deptId = parsePositiveInt(id);
  if (!deptId) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  try {
    const body = await req.json();
    const parsed = updateDeptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid department data" }, { status: 400 });
    }
    const [updated] = await db
      .update(departments)
      .set(parsed.data)
      .where(eq(departments.id, deptId))
      .returning();
    if (!updated) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }
    return NextResponse.json({ department: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update department");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("employees", "delete");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const deptId = parsePositiveInt(id);
  if (!deptId) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  try {
    await db.delete(departments).where(eq(departments.id, deptId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete department");
  }
}
