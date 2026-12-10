import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { materials } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt } from "@/lib/format";

const updateMatSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  unit: z.string().trim().min(1).max(40).optional(),
  minStockLevel: z.coerce.number().min(0).optional(),
  unitCost: z.coerce.number().min(0).optional(),
  supplierId: z.coerce.number().int().positive().nullable().optional(),
  warehouseLocation: z.string().trim().max(100).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("inventory", "write");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const matId = parsePositiveInt(id);
  if (!matId) {
    return NextResponse.json({ error: "Invalid material ID" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = updateMatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid material data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const patch: Partial<typeof materials.$inferInsert> = { updatedAt: new Date() };
    if (d.name !== undefined) patch.name = d.name;
    if (d.category !== undefined) patch.category = d.category;
    if (d.unit !== undefined) patch.unit = d.unit;
    if (d.minStockLevel !== undefined) patch.minStockLevel = d.minStockLevel.toFixed(2);
    if (d.unitCost !== undefined) patch.unitCost = d.unitCost.toFixed(2);
    if (d.supplierId !== undefined) patch.supplierId = d.supplierId;
    if (d.warehouseLocation !== undefined) patch.warehouseLocation = d.warehouseLocation;

    const [updated] = await db
      .update(materials)
      .set(patch)
      .where(eq(materials.id, matId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Material not found" }, { status: 404 });
    }
    return NextResponse.json({ material: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update material");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("inventory", "delete");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const matId = parsePositiveInt(id);
  if (!matId) {
    return NextResponse.json({ error: "Invalid material ID" }, { status: 400 });
  }

  try {
    const [deleted] = await db
      .delete(materials)
      .where(eq(materials.id, matId))
      .returning();
    if (!deleted) {
      return NextResponse.json({ error: "Material not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete material");
  }
}
