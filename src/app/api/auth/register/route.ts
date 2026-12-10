import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { roles, users } from "@/db/schema";
import { attachSessionCookie, signSessionToken } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(50)
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      "Username may only contain letters, numbers, dots, dashes, and underscores"
    ),
  email: z.string().trim().email("Valid email is required").max(150),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  phone: z.string().trim().max(40).optional().default(""),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration data" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const username = parsed.data.username.toLowerCase();
    const existing = await db
      .select({ id: users.id, username: users.username })
      .from(users)
      .where(or(eq(users.email, email), eq(users.username, username)))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        {
          error:
            existing[0].username === username
              ? "An account with this username already exists."
              : "An account with this email already exists.",
        },
        { status: 409 }
      );
    }

    // Always assign the least-privilege Viewer role on public registration
    const viewerRoles = await db
      .select()
      .from(roles)
      .where(eq(roles.name, "Viewer"))
      .limit(1);
    const viewerRole = viewerRoles[0];
    if (!viewerRole) {
      return NextResponse.json(
        { error: "System roles are not initialized yet." },
        { status: 500 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const [created] = await db
      .insert(users)
      .values({
        name: parsed.data.name,
        username,
        email,
        passwordHash,
        roleId: viewerRole.id,
        phone: parsed.data.phone,
        jobTitle: "Team Viewer",
        isActive: true,
        lastLoginAt: new Date(),
      })
      .returning({
        id: users.id,
        name: users.name,
        username: users.username,
        email: users.email,
        phone: users.phone,
        jobTitle: users.jobTitle,
        roleId: users.roleId,
      });

    const token = await signSessionToken(created.id, created.email);
    const res = NextResponse.json(
      {
        user: {
          ...created,
          roleName: viewerRole.name,
          permissions: viewerRole.permissions,
        },
      },
      { status: 201 }
    );
    attachSessionCookie(res, token, req);
    return res;
  } catch (error) {
    return handleApiError(error, "Unable to create account");
  }
}
