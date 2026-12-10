import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { departments } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { generateCode, handleApiError } from "@/lib/api-helpers";

const deptSchema = z.object({
  code: z.string().trim().max(30).optional(),
  name: z.string().trim().min(2, "Department name is required").max(120),
  description: z.string().trim().max(400).optional().default(""),
  headName: z.string().trim().max(120).optional().default(""),
  location: z.string().trim().max(120).optional().default("Headquarters"),
});

export async function POST(req: NextRequest) {
  const auth = await requirePermission("employees", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = deptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid department" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [created] = await db
      .insert(departments)
      .values({
        code: d.code && d.code.length > 0 ? d.code.toUpperCase() : generateCode("DEPT"),
        name: d.name,
        description: d.description,
        headName: d.headName,
        location: d.location,
      })
      .returning();

    return NextResponse.json({ department: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create department");
  }
}
