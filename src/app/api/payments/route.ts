import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { expenses, payments } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { generateCode, handleApiError } from "@/lib/api-helpers";
import { todayIsoDate } from "@/lib/format";

const paymentSchema = z.object({
  projectId: z.coerce.number().int().positive().nullable().optional(),
  expenseId: z.coerce.number().int().positive().nullable().optional(),
  direction: z.enum(["Incoming", "Outgoing"]).default("Outgoing"),
  partyName: z.string().trim().min(2, "Party name is required").max(160),
  amount: z.coerce.number().positive("Amount must be positive"),
  paymentMethod: z
    .enum(["Bank Transfer", "Check", "Cash", "Card"])
    .default("Bank Transfer"),
  referenceNo: z.string().trim().max(80).optional().default(""),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(["Completed", "Pending", "Failed"]).default("Completed"),
  notes: z.string().trim().max(400).optional().default(""),
});

export async function POST(req: NextRequest) {
  const auth = await requirePermission("finance", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payment data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await db.transaction(async (tx) => {
      const [payment] = await tx
        .insert(payments)
        .values({
          paymentNo: generateCode("PMT"),
          projectId: d.projectId ?? null,
          expenseId: d.expenseId ?? null,
          direction: d.direction,
          partyName: d.partyName,
          amount: d.amount.toFixed(2),
          paymentMethod: d.paymentMethod,
          referenceNo: d.referenceNo,
          paymentDate: d.paymentDate ?? todayIsoDate(),
          status: d.status,
          notes: d.notes,
        })
        .returning();

      if (d.direction === "Outgoing" && d.expenseId && d.status === "Completed") {
        const [exp] = await tx
          .select()
          .from(expenses)
          .where(eq(expenses.id, d.expenseId))
          .limit(1);
        if (exp) {
          const nextPaid = Math.min(
            Number(exp.amount),
            Number(exp.paidAmount) + d.amount
          );
          await tx
            .update(expenses)
            .set({
              paidAmount: nextPaid.toFixed(2),
              status: nextPaid >= Number(exp.amount) ? "Paid" : "Partial",
            })
            .where(eq(expenses.id, exp.id));
        }
      }

      return payment;
    });

    return NextResponse.json({ payment: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to record payment");
  }
}
