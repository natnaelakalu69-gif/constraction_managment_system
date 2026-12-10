import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { suppliers } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { generateCode, handleApiError } from "@/lib/api-helpers";

const supSchema = z.object({
  code: z.string().trim().max(40).optional(),
  name: z.string().trim().min(2, "Supplier name is required").max(160),
  contactPerson: z.string().trim().max(120).optional().default(""),
  category: z.string().trim().min(2).max(100).default("General Materials"),
  phone: z.string().trim().max(50).optional().default(""),
  email: z.string().trim().max(150).optional().default(""),
  address: z.string().trim().max(250).optional().default(""),
  taxId: z.string().trim().max(60).optional().default(""),
  rating: z.coerce.number().int().min(1).max(5).default(4),
  status: z.enum(["Active", "Inactive"]).default("Active"),
});

export async function POST(req: NextRequest) {
  const auth = await requirePermission("procurement", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = supSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid supplier data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [created] = await db
      .insert(suppliers)
      .values({
        code: d.code && d.code.length > 0 ? d.code.toUpperCase() : generateCode("SUP"),
        name: d.name,
        contactPerson: d.contactPerson,
        category: d.category,
        phone: d.phone,
        email: d.email,
        address: d.address,
        taxId: d.taxId,
        rating: d.rating,
        status: d.status,
      })
      .returning();

    return NextResponse.json({ supplier: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create supplier");
  }
}
