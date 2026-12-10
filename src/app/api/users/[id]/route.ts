import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt } from "@/lib/format";

const patchUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, "Invalid username format")
    .optional(),
  roleId: z.coerce.number().int().positive().optional(),
  phone: z.string().trim().max(50).optional(),
  jobTitle: z.string().trim().max(120).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(128).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("users", "write");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const userId = parsePositiveInt(id);
  if (!userId) return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });

  try {
    const body = await req.json();
    const parsed = patchUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid user update" },
        { status: 400 }
      );
    }

    if (userId === auth.user.id && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "You cannot deactivate your own active session." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const patch: Partial<typeof users.$inferInsert> = {};
    if (d.name !== undefined) patch.name = d.name;
    if (d.username !== undefined) patch.username = d.username.toLowerCase();
    if (d.roleId !== undefined) patch.roleId = d.roleId;
    if (d.phone !== undefined) patch.phone = d.phone;
    if (d.jobTitle !== undefined) patch.jobTitle = d.jobTitle;
    if (d.isActive !== undefined) patch.isActive = d.isActive;
    if (d.password) patch.passwordHash = await bcrypt.hash(d.password, 10);

    const [updated] = await db
      .update(users)
      .set(patch)
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        name: users.name,
        username: users.username,
        email: users.email,
        roleId: users.roleId,
        isActive: users.isActive,
      });

    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update user");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("users", "delete");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const userId = parsePositiveInt(id);
  if (!userId) return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });

  if (userId === auth.user.id) {
    return NextResponse.json(
      { error: "You cannot delete your own account." },
      { status: 400 }
    );
  }

  try {
    await db.delete(users).where(eq(users.id, userId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete user");
  }
}
