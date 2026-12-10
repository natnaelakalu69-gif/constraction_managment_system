import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { purchaseOrders } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { generateCode, handleApiError } from "@/lib/api-helpers";
import { todayIsoDate } from "@/lib/format";

const poSchema = z.object({
  supplierId: z.coerce.number().int().positive("Supplier is required"),
  projectId: z.coerce.number().int().positive().nullable().optional(),
  materialId: z.coerce.number().int().positive().nullable().optional(),
  itemDescription: z.string().trim().min(2, "Item description is required").max(300),
  quantity: z.coerce.number().positive("Quantity must be positive"),
  unitPrice: z.coerce.number().min(0, "Unit price must be >= 0"),
  status: z
    .enum(["Draft", "Submitted", "Approved", "Received", "Cancelled"])
    .default("Submitted"),
  orderDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  expectedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected date is required"),
  notes: z.string().trim().max(500).optional().default(""),
});

export async function POST(req: NextRequest) {
  const auth = await requirePermission("procurement", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = poSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid purchase order" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const totalAmount = d.quantity * d.unitPrice;
    const [created] = await db
      .insert(purchaseOrders)
      .values({
        poNumber: generateCode("PO"),
        supplierId: d.supplierId,
        projectId: d.projectId ?? null,
        materialId: d.materialId ?? null,
        itemDescription: d.itemDescription,
        quantity: d.quantity.toFixed(2),
        unitPrice: d.unitPrice.toFixed(2),
        totalAmount: totalAmount.toFixed(2),
        status: d.status,
        orderDate: d.orderDate ?? todayIsoDate(),
        expectedDate: d.expectedDate,
        notes: d.notes,
      })
      .returning();

    return NextResponse.json({ purchaseOrder: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create purchase order");
  }
}
