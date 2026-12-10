import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { suppliers } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt } from "@/lib/format";

const updateSupSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  contactPerson: z.string().trim().max(120).optional(),
  category: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(50).optional(),
  email: z.string().trim().max(150).optional(),
  address: z.string().trim().max(250).optional(),
  taxId: z.string().trim().max(60).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  status: z.enum(["Active", "Inactive"]).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("procurement", "write");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const supId = parsePositiveInt(id);
  if (!supId) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  try {
    const body = await req.json();
    const parsed = updateSupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid data" },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(suppliers)
      .set(parsed.data)
      .where(eq(suppliers.id, supId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    }
    return NextResponse.json({ supplier: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update supplier");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("procurement", "delete");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const supId = parsePositiveInt(id);
  if (!supId) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  try {
    await db.delete(suppliers).where(eq(suppliers.id, supId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete supplier");
  }
}
