import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  inventoryTransactions,
  materialRequests,
  materials,
  projects,
  suppliers,
} from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { generateCode, handleApiError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

const materialSchema = z.object({
  sku: z.string().trim().max(40).optional(),
  name: z.string().trim().min(2, "Material name is required").max(160),
  category: z.string().trim().min(2, "Category is required").max(80),
  unit: z.string().trim().min(1, "Unit is required").max(40),
  currentStock: z.coerce.number().min(0).default(0),
  minStockLevel: z.coerce.number().min(0).default(10),
  unitCost: z.coerce.number().min(0).default(0),
  supplierId: z.coerce.number().int().positive().nullable().optional(),
  warehouseLocation: z.string().trim().max(100).optional().default("Main Yard A"),
});

export async function GET() {
  const auth = await requirePermission("inventory", "read");
  if (auth.error) return auth.error;

  try {
    const [matRows, txRows, reqRows, supRows, projRows] = await Promise.all([
      db
        .select({
          id: materials.id,
          sku: materials.sku,
          name: materials.name,
          category: materials.category,
          unit: materials.unit,
          currentStock: materials.currentStock,
          minStockLevel: materials.minStockLevel,
          unitCost: materials.unitCost,
          supplierId: materials.supplierId,
          supplierName: suppliers.name,
          warehouseLocation: materials.warehouseLocation,
          updatedAt: materials.updatedAt,
        })
        .from(materials)
        .leftJoin(suppliers, eq(materials.supplierId, suppliers.id))
        .orderBy(materials.name),
      db
        .select({
          id: inventoryTransactions.id,
          materialId: inventoryTransactions.materialId,
          materialName: materials.name,
          sku: materials.sku,
          unit: materials.unit,
          projectId: inventoryTransactions.projectId,
          projectName: projects.name,
          type: inventoryTransactions.type,
          quantity: inventoryTransactions.quantity,
          unitCost: inventoryTransactions.unitCost,
          totalCost: inventoryTransactions.totalCost,
          referenceNo: inventoryTransactions.referenceNo,
          performedBy: inventoryTransactions.performedBy,
          notes: inventoryTransactions.notes,
          transactionDate: inventoryTransactions.transactionDate,
          createdAt: inventoryTransactions.createdAt,
        })
        .from(inventoryTransactions)
        .innerJoin(materials, eq(inventoryTransactions.materialId, materials.id))
        .leftJoin(projects, eq(inventoryTransactions.projectId, projects.id))
        .orderBy(desc(inventoryTransactions.transactionDate), desc(inventoryTransactions.id))
        .limit(100),
      db
        .select({
          id: materialRequests.id,
          requestNo: materialRequests.requestNo,
          projectId: materialRequests.projectId,
          projectName: projects.name,
          materialId: materialRequests.materialId,
          materialName: materials.name,
          unit: materials.unit,
          currentStock: materials.currentStock,
          quantity: materialRequests.quantity,
          requestedBy: materialRequests.requestedBy,
          neededByDate: materialRequests.neededByDate,
          priority: materialRequests.priority,
          status: materialRequests.status,
          notes: materialRequests.notes,
          createdAt: materialRequests.createdAt,
        })
        .from(materialRequests)
        .innerJoin(projects, eq(materialRequests.projectId, projects.id))
        .innerJoin(materials, eq(materialRequests.materialId, materials.id))
        .orderBy(desc(materialRequests.createdAt)),
      db
        .select({ id: suppliers.id, name: suppliers.name, code: suppliers.code })
        .from(suppliers)
        .orderBy(suppliers.name),
      db
        .select({ id: projects.id, name: projects.name, code: projects.code })
        .from(projects)
        .orderBy(projects.name),
    ]);

    // Aggregate material usage by project
    const usageByProjectMap = new Map<
      number,
      {
        projectId: number;
        projectName: string;
        totalCost: number;
        itemsCount: number;
        lines: Array<{
          materialName: string;
          unit: string;
          quantity: number;
          totalCost: number;
        }>;
      }
    >();

    for (const tx of txRows) {
      if (tx.type !== "STOCK_OUT" || !tx.projectId) continue;
      const existing = usageByProjectMap.get(tx.projectId) ?? {
        projectId: tx.projectId,
        projectName: tx.projectName ?? "Unknown Project",
        totalCost: 0,
        itemsCount: 0,
        lines: [],
      };
      existing.totalCost += Number(tx.totalCost || 0);
      existing.itemsCount += 1;
      const line = existing.lines.find((l) => l.materialName === tx.materialName);
      if (line) {
        line.quantity += Number(tx.quantity || 0);
        line.totalCost += Number(tx.totalCost || 0);
      } else {
        existing.lines.push({
          materialName: tx.materialName,
          unit: tx.unit,
          quantity: Number(tx.quantity || 0),
          totalCost: Number(tx.totalCost || 0),
        });
      }
      usageByProjectMap.set(tx.projectId, existing);
    }

    return NextResponse.json({
      materials: matRows,
      transactions: txRows,
      requests: reqRows,
      suppliers: supRows,
      projects: projRows,
      usageByProject: Array.from(usageByProjectMap.values()),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load inventory");
  }
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission("inventory", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = materialSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid material data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const sku = d.sku && d.sku.length > 0 ? d.sku.toUpperCase() : generateCode("MAT");

    const [created] = await db
      .insert(materials)
      .values({
        sku,
        name: d.name,
        category: d.category,
        unit: d.unit,
        currentStock: d.currentStock.toFixed(2),
        minStockLevel: d.minStockLevel.toFixed(2),
        unitCost: d.unitCost.toFixed(2),
        supplierId: d.supplierId ?? null,
        warehouseLocation: d.warehouseLocation,
      })
      .returning();

    return NextResponse.json({ material: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to register material");
  }
}
