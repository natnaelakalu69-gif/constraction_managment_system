import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { equipment } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt } from "@/lib/format";

const patchEqSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  model: z.string().trim().max(100).optional(),
  status: z.enum(["Available", "Allocated", "Maintenance", "Retired"]).optional(),
  projectId: z.coerce.number().int().positive().nullable().optional(),
  operatorName: z.string().trim().max(120).optional(),
  usageHours: z.coerce.number().min(0).optional(),
  addUsageHours: z.coerce.number().min(0).max(500).optional(),
  dailyCost: z.coerce.number().min(0).optional(),
  nextMaintenanceDate: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(500).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("equipment", "write");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const eqId = parsePositiveInt(id);
  if (!eqId) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  try {
    const body = await req.json();
    const parsed = patchEqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid equipment update" }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(equipment)
      .where(eq(equipment.id, eqId))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Equipment not found" }, { status: 404 });
    }

    const d = parsed.data;
    const patch: Partial<typeof equipment.$inferInsert> = {};
    if (d.name !== undefined) patch.name = d.name;
    if (d.category !== undefined) patch.category = d.category;
    if (d.model !== undefined) patch.model = d.model;
    if (d.status !== undefined) patch.status = d.status;
    if (d.projectId !== undefined) patch.projectId = d.projectId;
    if (d.operatorName !== undefined) patch.operatorName = d.operatorName;
    if (d.dailyCost !== undefined) patch.dailyCost = d.dailyCost.toFixed(2);
    if (d.nextMaintenanceDate !== undefined) {
      patch.nextMaintenanceDate = d.nextMaintenanceDate || null;
    }
    if (d.notes !== undefined) patch.notes = d.notes;

    if (d.addUsageHours !== undefined) {
      patch.usageHours = (Number(existing.usageHours) + d.addUsageHours).toFixed(1);
    } else if (d.usageHours !== undefined) {
      patch.usageHours = d.usageHours.toFixed(1);
    }

    const [updated] = await db
      .update(equipment)
      .set(patch)
      .where(eq(equipment.id, eqId))
      .returning();

    return NextResponse.json({ equipment: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update equipment");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("equipment", "delete");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const eqId = parsePositiveInt(id);
  if (!eqId) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  try {
    await db.delete(equipment).where(eq(equipment.id, eqId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete equipment");
  }
}
