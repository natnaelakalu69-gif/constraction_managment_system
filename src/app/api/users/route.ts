import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { roles, users } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(50)
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      "Username may only contain letters, numbers, dots, dashes, and underscores"
    ),
  email: z.string().trim().email("Valid email required").max(150),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  roleId: z.coerce.number().int().positive("Role is required"),
  phone: z.string().trim().max(50).optional().default(""),
  jobTitle: z.string().trim().max(120).optional().default(""),
  isActive: z.boolean().optional().default(true),
});

export async function GET() {
  const auth = await requirePermission("users", "read");
  if (auth.error) return auth.error;

  try {
    const [userRows, roleRows] = await Promise.all([
      db
        .select({
          id: users.id,
          name: users.name,
          username: users.username,
          email: users.email,
          roleId: users.roleId,
          roleName: roles.name,
          phone: users.phone,
          jobTitle: users.jobTitle,
          isActive: users.isActive,
          lastLoginAt: users.lastLoginAt,
          createdAt: users.createdAt,
        })
        .from(users)
        .innerJoin(roles, eq(users.roleId, roles.id))
        .orderBy(users.id),
      db.select().from(roles).orderBy(roles.id),
    ]);

    return NextResponse.json({
      users: userRows,
      roles: roleRows.map((r) => ({
        ...r,
        userCount: userRows.filter((u) => u.roleId === r.id).length,
      })),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load users and roles");
  }
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission("users", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid user data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const passwordHash = await bcrypt.hash(d.password, 10);

    const [created] = await db
      .insert(users)
      .values({
        name: d.name,
        username: d.username.toLowerCase(),
        email: d.email.toLowerCase(),
        passwordHash,
        roleId: d.roleId,
        phone: d.phone,
        jobTitle: d.jobTitle,
        isActive: d.isActive,
      })
      .returning({
        id: users.id,
        name: users.name,
        username: users.username,
        email: users.email,
        roleId: users.roleId,
        phone: users.phone,
        jobTitle: users.jobTitle,
        isActive: users.isActive,
        createdAt: users.createdAt,
      });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create user");
  }
}
