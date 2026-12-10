import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projectReports } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt } from "@/lib/format";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("reports", "delete");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const reportId = parsePositiveInt(id);
  if (!reportId) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  try {
    await db.delete(projectReports).where(eq(projectReports.id, reportId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete report");
  }
}
