import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { companySettings, notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import {
  DEFAULT_CURRENCY,
  resolveCurrencySymbol,
} from "@/lib/format";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [[settingsRow], [unreadRow]] = await Promise.all([
    db.select().from(companySettings).limit(1),
    db
      .select({ value: count() })
      .from(notifications)
      .where(eq(notifications.isRead, false)),
  ]);

  return (
    <AppShell
      user={{
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        phone: user.phone,
        jobTitle: user.jobTitle,
        roleId: user.roleId,
        roleName: user.roleName,
        permissions: user.permissions,
      }}
      settings={{
        companyName: settingsRow?.companyName ?? "BuildCore Construction Group",
        currency:
          !settingsRow?.currency || settingsRow.currency === "USD"
            ? DEFAULT_CURRENCY
            : settingsRow.currency,
        currencySymbol: resolveCurrencySymbol(settingsRow?.currencySymbol),
      }}
      initialUnreadCount={unreadRow?.value ?? 0}
    >
      {children}
    </AppShell>
  );
}
