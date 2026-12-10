import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { roles, users, type RolePermissions } from "@/db/schema";
import { hasPermission, type AppModuleKey, type PermissionAction } from "./rbac";

export const SESSION_COOKIE_NAME = "buildcore_session";

function getSecretKey(): Uint8Array {
  const secret =
    process.env.SESSION_SECRET ||
    "buildcore-cms-jwt-secret-key-2026-please-override-in-production";
  return new TextEncoder().encode(secret);
}

export interface AuthUser {
  id: number;
  name: string;
  username: string;
  email: string;
  phone: string;
  jobTitle: string;
  roleId: number;
  roleName: string;
  permissions: RolePermissions;
  isActive: boolean;
}

export async function signSessionToken(userId: number, email: string): Promise<string> {
  return new SignJWT({ sub: String(userId), email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export function attachSessionCookie(
  res: NextResponse,
  token: string,
  req?: NextRequest
): void {
  const forwardedProto = req?.headers.get("x-forwarded-proto");
  const isHttps =
    forwardedProto === "https" ||
    process.env.COOKIE_SECURE === "true" ||
    (req?.nextUrl?.protocol === "https:" && process.env.NODE_ENV === "production");

  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getUserFromToken(token: string | undefined): Promise<AuthUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    const userId = Number(payload.sub);
    if (!Number.isFinite(userId) || userId <= 0) return null;

    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        username: users.username,
        email: users.email,
        phone: users.phone,
        jobTitle: users.jobTitle,
        roleId: users.roleId,
        isActive: users.isActive,
        roleName: roles.name,
        permissions: roles.permissions,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(eq(users.id, userId))
      .limit(1);

    const row = rows[0];
    if (!row || !row.isActive) return null;

    return {
      id: row.id,
      name: row.name,
      username: row.username,
      email: row.email,
      phone: row.phone ?? "",
      jobTitle: row.jobTitle ?? row.roleName,
      roleId: row.roleId,
      roleName: row.roleName,
      permissions: row.permissions ?? {},
      isActive: row.isActive,
    };
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return await getUserFromToken(token);
  } catch {
    return null;
  }
}

export async function requireAuth(): Promise<
  { user: AuthUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      ),
    };
  }
  return { user };
}

export async function requirePermission(
  moduleKey: AppModuleKey,
  action: PermissionAction = "read"
): Promise<
  { user: AuthUser; error?: never } | { user?: never; error: NextResponse }
> {
  const auth = await requireAuth();
  if (auth.error) return auth;

  if (
    auth.user.roleName !== "Super Admin" &&
    !hasPermission(auth.user.permissions, moduleKey, action)
  ) {
    return {
      error: NextResponse.json(
        {
          error: `Forbidden: Your role (${auth.user.roleName}) lacks ${action} permission for ${moduleKey}.`,
        },
        { status: 403 }
      ),
    };
  }

  return auth;
}
