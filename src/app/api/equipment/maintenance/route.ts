import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { equipment, equipmentMaintenance } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { todayIsoDate } from "@/lib/format";

const maintSchema = z.object({
  equipmentId: z.coerce.number().int().positive("Equipment is required"),
  serviceType: z.enum(["Preventive", "Repair", "Inspection", "Overhaul"]),
  description: z.string().trim().min(3, "Service description is required").max(500),
  cost: z.coerce.number().min(0).default(0),
  performedBy: z.string().trim().max(120).optional().default("Fleet Workshop"),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  nextDueDate: z.string().trim().optional().nullable(),
  status: z.enum(["Scheduled", "In Progress", "Completed"]).default("Completed"),
});

export async function POST(req: NextRequest) {
  const auth = await requirePermission("equipment", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = maintSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid maintenance record" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const serviceDate = d.serviceDate ?? todayIsoDate();

    const created = await db.transaction(async (tx) => {
      const [rec] = await tx
        .insert(equipmentMaintenance)
        .values({
          equipmentId: d.equipmentId,
          serviceType: d.serviceType,
          description: d.description,
          cost: d.cost.toFixed(2),
          performedBy: d.performedBy,
          serviceDate,
          nextDueDate: d.nextDueDate || null,
          status: d.status,
        })
        .returning();

      const patch: Partial<typeof equipment.$inferInsert> = {
        lastMaintenanceDate: serviceDate,
      };
      if (d.nextDueDate) patch.nextMaintenanceDate = d.nextDueDate;
      if (d.status === "In Progress") {
        patch.status = "Maintenance";
      }
      await tx.update(equipment).set(patch).where(eq(equipment.id, d.equipmentId));
      return rec;
    });

    return NextResponse.json({ maintenance: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to log maintenance record");
  }
}
