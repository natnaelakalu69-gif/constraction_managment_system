import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { expenses } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { generateCode, handleApiError } from "@/lib/api-helpers";
import { todayIsoDate } from "@/lib/format";

const expenseSchema = z.object({
  projectId: z.coerce.number().int().positive().nullable().optional(),
  category: z.enum(["Material", "Labor", "Equipment", "Subcontractor", "Overhead"]),
  description: z.string().trim().min(2, "Description is required").max(300),
  vendorName: z.string().trim().max(150).optional().default(""),
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  paidAmount: z.coerce.number().min(0).optional().default(0),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(["Pending", "Approved", "Partial", "Paid"]).optional(),
  receiptRef: z.string().trim().max(80).optional().default(""),
});

export async function POST(req: NextRequest) {
  const auth = await requirePermission("finance", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid expense data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const paid = Math.min(d.amount, d.paidAmount ?? 0);
    const derivedStatus =
      d.status ??
      (paid >= d.amount ? "Paid" : paid > 0 ? "Partial" : "Pending");

    const [created] = await db
      .insert(expenses)
      .values({
        expenseNo: generateCode("EXP"),
        projectId: d.projectId ?? null,
        category: d.category,
        description: d.description,
        vendorName: d.vendorName,
        amount: d.amount.toFixed(2),
        paidAmount: paid.toFixed(2),
        expenseDate: d.expenseDate ?? todayIsoDate(),
        status: derivedStatus,
        receiptRef: d.receiptRef,
      })
      .returning();

    return NextResponse.json({ expense: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create expense");
  }
}
