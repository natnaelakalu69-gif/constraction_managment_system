import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import "./globals.css";
import { I18nProvider } from "@/components/I18nProvider";
import { normalizeLocale } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "BuildCore CMS - Construction Management System",
  description:
    "Centralized Construction Management System for projects, workforce, attendance, inventory, procurement, equipment, finance, payroll, and analytics.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const initialLocale = normalizeLocale(cookieStore.get("bcms_locale")?.value);

  return (
    <html lang={initialLocale}>
      <body className="font-sans bg-slate-50 text-slate-900 antialiased">
        <I18nProvider initialLocale={initialLocale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
