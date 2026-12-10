import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { materials, projects, purchaseOrders, suppliers } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePermission("procurement", "read");
  if (auth.error) return auth.error;

  try {
    const [supRows, poRows, projRows, matRows] = await Promise.all([
      db.select().from(suppliers).orderBy(suppliers.name),
      db
        .select({
          id: purchaseOrders.id,
          poNumber: purchaseOrders.poNumber,
          supplierId: purchaseOrders.supplierId,
          supplierName: suppliers.name,
          projectId: purchaseOrders.projectId,
          projectName: projects.name,
          materialId: purchaseOrders.materialId,
          materialName: materials.name,
          itemDescription: purchaseOrders.itemDescription,
          quantity: purchaseOrders.quantity,
          unitPrice: purchaseOrders.unitPrice,
          totalAmount: purchaseOrders.totalAmount,
          status: purchaseOrders.status,
          orderDate: purchaseOrders.orderDate,
          expectedDate: purchaseOrders.expectedDate,
          notes: purchaseOrders.notes,
          createdAt: purchaseOrders.createdAt,
        })
        .from(purchaseOrders)
        .innerJoin(suppliers, eq(purchaseOrders.supplierId, suppliers.id))
        .leftJoin(projects, eq(purchaseOrders.projectId, projects.id))
        .leftJoin(materials, eq(purchaseOrders.materialId, materials.id))
        .orderBy(desc(purchaseOrders.createdAt)),
      db
        .select({ id: projects.id, name: projects.name, code: projects.code })
        .from(projects)
        .orderBy(projects.name),
      db
        .select({
          id: materials.id,
          name: materials.name,
          sku: materials.sku,
          unit: materials.unit,
          unitCost: materials.unitCost,
        })
        .from(materials)
        .orderBy(materials.name),
    ]);

    return NextResponse.json({
      suppliers: supRows,
      purchaseOrders: poRows,
      projects: projRows,
      materials: matRows,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load procurement data");
  }
}
