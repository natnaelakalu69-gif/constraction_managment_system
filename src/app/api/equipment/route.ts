import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { equipment, equipmentMaintenance, projects } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { generateCode, handleApiError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

const eqSchema = z.object({
  assetCode: z.string().trim().max(40).optional(),
  name: z.string().trim().min(2, "Equipment name is required").max(160),
  category: z.string().trim().min(2).max(80),
  model: z.string().trim().max(100).optional().default(""),
  serialNumber: z.string().trim().max(100).optional().default(""),
  status: z
    .enum(["Available", "Allocated", "Maintenance", "Retired"])
    .default("Available"),
  projectId: z.coerce.number().int().positive().nullable().optional(),
  operatorName: z.string().trim().max(120).optional().default(""),
  usageHours: z.coerce.number().min(0).default(0),
  dailyCost: z.coerce.number().min(0).default(0),
  purchaseDate: z.string().trim().optional().nullable(),
  nextMaintenanceDate: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(500).optional().default(""),
});

export async function GET() {
  const auth = await requirePermission("equipment", "read");
  if (auth.error) return auth.error;

  try {
    const [eqRows, maintRows, projRows] = await Promise.all([
      db
        .select({
          id: equipment.id,
          assetCode: equipment.assetCode,
          name: equipment.name,
          category: equipment.category,
          model: equipment.model,
          serialNumber: equipment.serialNumber,
          status: equipment.status,
          projectId: equipment.projectId,
          projectName: projects.name,
          operatorName: equipment.operatorName,
          usageHours: equipment.usageHours,
          dailyCost: equipment.dailyCost,
          purchaseDate: equipment.purchaseDate,
          lastMaintenanceDate: equipment.lastMaintenanceDate,
          nextMaintenanceDate: equipment.nextMaintenanceDate,
          notes: equipment.notes,
        })
        .from(equipment)
        .leftJoin(projects, eq(equipment.projectId, projects.id))
        .orderBy(equipment.assetCode),
      db
        .select({
          id: equipmentMaintenance.id,
          equipmentId: equipmentMaintenance.equipmentId,
          assetCode: equipment.assetCode,
          equipmentName: equipment.name,
          serviceType: equipmentMaintenance.serviceType,
          description: equipmentMaintenance.description,
          cost: equipmentMaintenance.cost,
          performedBy: equipmentMaintenance.performedBy,
          serviceDate: equipmentMaintenance.serviceDate,
          nextDueDate: equipmentMaintenance.nextDueDate,
          status: equipmentMaintenance.status,
        })
        .from(equipmentMaintenance)
        .innerJoin(equipment, eq(equipmentMaintenance.equipmentId, equipment.id))
        .orderBy(desc(equipmentMaintenance.serviceDate), desc(equipmentMaintenance.id)),
      db
        .select({ id: projects.id, name: projects.name, code: projects.code })
        .from(projects)
        .orderBy(projects.name),
    ]);

    return NextResponse.json({
      equipment: eqRows,
      maintenance: maintRows,
      projects: projRows,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load equipment");
  }
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission("equipment", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = eqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid equipment data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const status = d.projectId && d.status === "Available" ? "Allocated" : d.status;
    const [created] = await db
      .insert(equipment)
      .values({
        assetCode:
          d.assetCode && d.assetCode.length > 0
            ? d.assetCode.toUpperCase()
            : generateCode("EQP"),
        name: d.name,
        category: d.category,
        model: d.model,
        serialNumber: d.serialNumber,
        status,
        projectId: d.projectId ?? null,
        operatorName: d.operatorName || "Unassigned",
        usageHours: d.usageHours.toFixed(1),
        dailyCost: d.dailyCost.toFixed(2),
        purchaseDate: d.purchaseDate || null,
        nextMaintenanceDate: d.nextMaintenanceDate || null,
        notes: d.notes,
      })
      .returning();

    return NextResponse.json({ equipment: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to register equipment");
  }
}
