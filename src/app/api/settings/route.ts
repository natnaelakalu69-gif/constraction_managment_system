import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { companySettings } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import {
  DEFAULT_CURRENCY,
  DEFAULT_CURRENCY_SYMBOL,
  resolveCurrencySymbol,
} from "@/lib/format";

export const dynamic = "force-dynamic";

const settingsSchema = z.object({
  companyName: z.string().trim().min(2).max(150),
  tagline: z.string().trim().max(200).optional().default(""),
  registrationNo: z.string().trim().max(80).optional().default(""),
  address: z.string().trim().max(250).optional().default(""),
  phone: z.string().trim().max(50).optional().default(""),
  email: z.string().trim().email().max(150),
  website: z.string().trim().max(150).optional().default(""),
  currency: z.string().trim().min(2).max(10).default(DEFAULT_CURRENCY),
  currencySymbol: z
    .string()
    .min(1)
    .max(5)
    .default(DEFAULT_CURRENCY_SYMBOL),
  fiscalYearStart: z.string().trim().min(2).max(30).default("January"),
  standardWorkHours: z.coerce.number().int().min(4).max(16).default(8),
  overtimeMultiplier: z.coerce.number().min(1).max(4).default(1.5),
  lowStockAlertsEnabled: z.boolean().default(true),
});

export async function GET() {
  const auth = await requirePermission("settings", "read");
  if (auth.error) return auth.error;

  try {
    const [row] = await db.select().from(companySettings).limit(1);
    return NextResponse.json({ settings: row ?? null });
  } catch (error) {
    return handleApiError(error, "Failed to load company settings");
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission("settings", "write");
  if (auth.error) return auth.error;

  try {
    const rawBody = await req.json();
    const body =
      rawBody && typeof rawBody === "object"
        ? {
            ...rawBody,
            currency:
              !rawBody.currency || rawBody.currency === "USD"
                ? DEFAULT_CURRENCY
                : rawBody.currency,
            currencySymbol: resolveCurrencySymbol(rawBody.currencySymbol),
          }
        : rawBody;
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [existing] = await db.select().from(companySettings).limit(1);

    if (existing) {
      const [updated] = await db
        .update(companySettings)
        .set({
          companyName: d.companyName,
          tagline: d.tagline,
          registrationNo: d.registrationNo,
          address: d.address,
          phone: d.phone,
          email: d.email,
          website: d.website,
          currency: d.currency,
          currencySymbol: d.currencySymbol,
          fiscalYearStart: d.fiscalYearStart,
          standardWorkHours: d.standardWorkHours,
          overtimeMultiplier: d.overtimeMultiplier.toFixed(2),
          lowStockAlertsEnabled: d.lowStockAlertsEnabled,
          updatedAt: new Date(),
        })
        .where(eq(companySettings.id, existing.id))
        .returning();
      return NextResponse.json({ settings: updated });
    }

    const [created] = await db
      .insert(companySettings)
      .values({
        companyName: d.companyName,
        tagline: d.tagline,
        registrationNo: d.registrationNo,
        address: d.address,
        phone: d.phone,
        email: d.email,
        website: d.website,
        currency: d.currency,
        currencySymbol: d.currencySymbol,
        fiscalYearStart: d.fiscalYearStart,
        standardWorkHours: d.standardWorkHours,
        overtimeMultiplier: d.overtimeMultiplier.toFixed(2),
        lowStockAlertsEnabled: d.lowStockAlertsEnabled,
      })
      .returning();
    return NextResponse.json({ settings: created });
  } catch (error) {
    return handleApiError(error, "Failed to save settings");
  }
}
