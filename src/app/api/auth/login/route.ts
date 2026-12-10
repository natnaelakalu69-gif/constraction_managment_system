import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { roles, users } from "@/db/schema";
import { attachSessionCookie, signSessionToken } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required").max(150),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials" },
        { status: 400 }
      );
    }

    const identifier = parsed.data.username.toLowerCase();
    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        username: users.username,
        email: users.email,
        passwordHash: users.passwordHash,
        phone: users.phone,
        jobTitle: users.jobTitle,
        isActive: users.isActive,
        roleId: users.roleId,
        roleName: roles.name,
        permissions: roles.permissions,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(or(eq(users.username, identifier), eq(users.email, identifier)))
      .limit(1);

    const user = rows[0];
    if (!user) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "This account has been deactivated. Contact your administrator." },
        { status: 403 }
      );
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, user.id));

    const token = await signSessionToken(user.id, user.email);
    const res = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        phone: user.phone ?? "",
        jobTitle: user.jobTitle ?? user.roleName,
        roleId: user.roleId,
        roleName: user.roleName,
        permissions: user.permissions,
      },
    });
    attachSessionCookie(res, token, req);
    return res;
  } catch (error) {
    return handleApiError(error, "Unable to sign in");
  }
}
