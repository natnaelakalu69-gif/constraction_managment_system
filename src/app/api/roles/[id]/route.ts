import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { roles } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt } from "@/lib/format";

const permSchema = z.object({
  read: z.boolean(),
  write: z.boolean(),
  delete: z.boolean(),
});

const patchRoleSchema = z.object({
  description: z.string().trim().max(300).optional(),
  permissions: z.record(z.string(), permSchema),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("users", "write");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const roleId = parsePositiveInt(id);
  if (!roleId) return NextResponse.json({ error: "Invalid role ID" }, { status: 400 });

  try {
    const [existing] = await db
      .select()
      .from(roles)
      .where(eq(roles.id, roleId))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Role not found" }, { status: 404 });
    }
    if (existing.name === "Super Admin") {
      return NextResponse.json(
        { error: "Super Admin permissions cannot be restricted." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = patchRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid permissions format" }, { status: 400 });
    }

    const [updated] = await db
      .update(roles)
      .set({
        permissions: parsed.data.permissions,
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description }
          : {}),
      })
      .where(eq(roles.id, roleId))
      .returning();

    return NextResponse.json({ role: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update role permissions");
  }
}
