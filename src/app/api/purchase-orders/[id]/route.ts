import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { inventoryTransactions, materials, purchaseOrders } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt, todayIsoDate } from "@/lib/format";

const poPatchSchema = z.object({
  status: z.enum(["Draft", "Submitted", "Approved", "Received", "Cancelled"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("procurement", "write");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const poId = parsePositiveInt(id);
  if (!poId) return NextResponse.json({ error: "Invalid PO ID" }, { status: 400 });

  try {
    const body = await req.json();
    const parsed = poPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(purchaseOrders)
        .where(eq(purchaseOrders.id, poId))
        .limit(1);

      if (!existing) {
        return { error: "Purchase order not found", status: 404 as const };
      }

      // Auto stock-in when marking PO as Received for the first time
      if (
        parsed.data.status === "Received" &&
        existing.status !== "Received" &&
        existing.materialId
      ) {
        const [mat] = await tx
          .select()
          .from(materials)
          .where(eq(materials.id, existing.materialId))
          .limit(1);
        if (mat) {
          const qty = Number(existing.quantity);
          const nextStock = Number(mat.currentStock) + qty;
          await tx
            .update(materials)
            .set({ currentStock: nextStock.toFixed(2), updatedAt: new Date() })
            .where(eq(materials.id, mat.id));

          await tx.insert(inventoryTransactions).values({
            materialId: mat.id,
            projectId: existing.projectId,
            type: "STOCK_IN",
            quantity: qty.toFixed(2),
            unitCost: existing.unitPrice,
            totalCost: existing.totalAmount,
            referenceNo: existing.poNumber,
            performedBy: auth.user.name,
            notes: `Auto stock-in from received ${existing.poNumber}`,
            transactionDate: todayIsoDate(),
          });
        }
      }

      const [updated] = await tx
        .update(purchaseOrders)
        .set({ status: parsed.data.status })
        .where(eq(purchaseOrders.id, poId))
        .returning();

      return { purchaseOrder: updated };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to update purchase order");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("procurement", "delete");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const poId = parsePositiveInt(id);
  if (!poId) return NextResponse.json({ error: "Invalid PO ID" }, { status: 400 });

  try {
    await db.delete(purchaseOrders).where(eq(purchaseOrders.id, poId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete purchase order");
  }
}
