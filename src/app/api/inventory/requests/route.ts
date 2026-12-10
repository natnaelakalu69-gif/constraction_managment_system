import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { materialRequests } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { generateCode, handleApiError } from "@/lib/api-helpers";

const reqSchema = z.object({
  projectId: z.coerce.number().int().positive("Project is required"),
  materialId: z.coerce.number().int().positive("Material is required"),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  neededByDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Needed-by date required"),
  priority: z.enum(["Low", "Normal", "Urgent"]).default("Normal"),
  notes: z.string().trim().max(500).optional().default(""),
});

export async function POST(req: NextRequest) {
  const auth = await requirePermission("inventory", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = reqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid material request" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [created] = await db
      .insert(materialRequests)
      .values({
        requestNo: generateCode("MR"),
        projectId: d.projectId,
        materialId: d.materialId,
        quantity: d.quantity.toFixed(2),
        requestedBy: auth.user.name,
        neededByDate: d.neededByDate,
        priority: d.priority,
        status: "Pending",
        notes: d.notes,
      })
      .returning();

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create material request");
  }
}
