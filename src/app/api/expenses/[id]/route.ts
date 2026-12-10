import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { expenses } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt } from "@/lib/format";

const patchSchema = z.object({
  status: z.enum(["Pending", "Approved", "Partial", "Paid"]).optional(),
  paidAmount: z.coerce.number().min(0).optional(),
  description: z.string().trim().min(2).max(300).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("finance", "write");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const expId = parsePositiveInt(id);
  if (!expId) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid expense update" }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(expenses)
      .where(eq(expenses.id, expId))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    const patch: Partial<typeof expenses.$inferInsert> = {};
    const totalAmt = Number(existing.amount);
    if (parsed.data.description !== undefined) {
      patch.description = parsed.data.description;
    }
    if (parsed.data.paidAmount !== undefined) {
      const clamped = Math.min(totalAmt, parsed.data.paidAmount);
      patch.paidAmount = clamped.toFixed(2);
      patch.status =
        clamped >= totalAmt ? "Paid" : clamped > 0 ? "Partial" : existing.status;
    }
    if (parsed.data.status !== undefined) {
      patch.status = parsed.data.status;
      if (parsed.data.status === "Paid") {
        patch.paidAmount = totalAmt.toFixed(2);
      }
    }

    const [updated] = await db
      .update(expenses)
      .set(patch)
      .where(eq(expenses.id, expId))
      .returning();

    return NextResponse.json({ expense: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update expense");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("finance", "delete");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const expId = parsePositiveInt(id);
  if (!expId) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  try {
    await db.delete(expenses).where(eq(expenses.id, expId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete expense");
  }
}
