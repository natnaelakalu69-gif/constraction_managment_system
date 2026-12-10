import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  inventoryTransactions,
  materialRequests,
  materials,
} from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt, todayIsoDate } from "@/lib/format";

const statusSchema = z.object({
  status: z.enum(["Pending", "Approved", "Fulfilled", "Rejected"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("inventory", "write");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const reqId = parsePositiveInt(id);
  if (!reqId) {
    return NextResponse.json({ error: "Invalid request ID" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(materialRequests)
        .where(eq(materialRequests.id, reqId))
        .limit(1);

      if (!existing) {
        return { error: "Material request not found", status: 404 as const };
      }

      if (parsed.data.status === "Fulfilled" && existing.status !== "Fulfilled") {
        const [mat] = await tx
          .select()
          .from(materials)
          .where(eq(materials.id, existing.materialId))
          .limit(1);

        if (!mat) {
          return { error: "Linked material not found", status: 404 as const };
        }
        const qty = Number(existing.quantity);
        const current = Number(mat.currentStock);
        if (qty > current) {
          return {
            error: `Cannot fulfill: only ${current} ${mat.unit} in stock (requested ${qty}).`,
            status: 400 as const,
          };
        }

        await tx
          .update(materials)
          .set({
            currentStock: (current - qty).toFixed(2),
            updatedAt: new Date(),
          })
          .where(eq(materials.id, mat.id));

        const unitCost = Number(mat.unitCost);
        await tx.insert(inventoryTransactions).values({
          materialId: mat.id,
          projectId: existing.projectId,
          type: "STOCK_OUT",
          quantity: qty.toFixed(2),
          unitCost: unitCost.toFixed(2),
          totalCost: (qty * unitCost).toFixed(2),
          referenceNo: existing.requestNo,
          performedBy: auth.user.name,
          notes: `Fulfilled material request ${existing.requestNo}`,
          transactionDate: todayIsoDate(),
        });
      }

      const [updated] = await tx
        .update(materialRequests)
        .set({ status: parsed.data.status })
        .where(eq(materialRequests.id, reqId))
        .returning();

      return { request: updated };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to update material request");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("inventory", "delete");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const reqId = parsePositiveInt(id);
  if (!reqId) {
    return NextResponse.json({ error: "Invalid request ID" }, { status: 400 });
  }

  try {
    await db.delete(materialRequests).where(eq(materialRequests.id, reqId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete material request");
  }
}
