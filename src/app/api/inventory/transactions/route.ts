import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { inventoryTransactions, materials, notifications } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { generateCode, handleApiError } from "@/lib/api-helpers";
import { todayIsoDate } from "@/lib/format";

const txSchema = z.object({
  materialId: z.coerce.number().int().positive("Material is required"),
  projectId: z.coerce.number().int().positive().nullable().optional(),
  type: z.enum(["STOCK_IN", "STOCK_OUT", "ADJUSTMENT"]),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  unitCost: z.coerce.number().min(0).optional(),
  referenceNo: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(500).optional().default(""),
  transactionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requirePermission("inventory", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = txSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid stock transaction" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const result = await db.transaction(async (tx) => {
      const [mat] = await tx
        .select()
        .from(materials)
        .where(eq(materials.id, d.materialId))
        .limit(1);

      if (!mat) {
        return { error: "Material not found", status: 404 as const };
      }

      const current = Number(mat.currentStock);
      let nextStock = current;
      if (d.type === "STOCK_IN") {
        nextStock = current + d.quantity;
      } else if (d.type === "STOCK_OUT") {
        if (d.quantity > current) {
          return {
            error: `Insufficient stock. Available: ${current} ${mat.unit}`,
            status: 400 as const,
          };
        }
        nextStock = current - d.quantity;
      } else {
        nextStock = d.quantity;
      }

      const unitCost = d.unitCost !== undefined ? d.unitCost : Number(mat.unitCost);
      const totalCost = unitCost * d.quantity;

      const [updatedMat] = await tx
        .update(materials)
        .set({
          currentStock: nextStock.toFixed(2),
          updatedAt: new Date(),
        })
        .where(eq(materials.id, mat.id))
        .returning();

      const prefix = d.type === "STOCK_IN" ? "GRN" : d.type === "STOCK_OUT" ? "ISS" : "ADJ";
      const [createdTx] = await tx
        .insert(inventoryTransactions)
        .values({
          materialId: mat.id,
          projectId: d.projectId ?? null,
          type: d.type,
          quantity: d.quantity.toFixed(2),
          unitCost: unitCost.toFixed(2),
          totalCost: totalCost.toFixed(2),
          referenceNo:
            d.referenceNo && d.referenceNo.length > 0
              ? d.referenceNo
              : generateCode(prefix),
          performedBy: auth.user.name,
          notes: d.notes,
          transactionDate: d.transactionDate ?? todayIsoDate(),
        })
        .returning();

      if (nextStock <= Number(mat.minStockLevel)) {
        await tx.insert(notifications).values({
          title: `Low Stock Alert: ${mat.name}`,
          message: `Stock dropped to ${nextStock.toFixed(2)} ${mat.unit} (min level: ${Number(mat.minStockLevel)} ${mat.unit}).`,
          type: nextStock === 0 ? "alert" : "warning",
          module: "inventory",
          link: "/inventory",
          isRead: false,
        });
      }

      return { transaction: createdTx, material: updatedMat };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to record stock transaction");
  }
}
