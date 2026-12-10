import { NextResponse } from "next/server";
import { eq, count } from "drizzle-orm";
import { db } from "@/db";
import { companySettings, notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const [settingsRow] = await db.select().from(companySettings).limit(1);
  const [{ value: unreadNotifications }] = await db
    .select({ value: count() })
    .from(notifications)
    .where(eq(notifications.isRead, false));

  return NextResponse.json({
    user,
    settings: settingsRow ?? null,
    unreadNotifications,
  });
}
