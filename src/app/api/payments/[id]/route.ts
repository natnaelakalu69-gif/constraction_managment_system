import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { payments } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt } from "@/lib/format";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("finance", "delete");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const payId = parsePositiveInt(id);
  if (!payId) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  try {
    await db.delete(payments).where(eq(payments.id, payId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete payment");
  }
}
