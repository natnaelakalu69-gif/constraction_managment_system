import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { projectTasks } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt } from "@/lib/format";

const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(800).optional(),
  priority: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
  status: z.enum(["Todo", "In Progress", "Review", "Completed"]).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  completionPct: z.coerce.number().int().min(0).max(100).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("projects", "write");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const taskId = parsePositiveInt(id);
  if (!taskId) {
    return NextResponse.json({ error: "Invalid task ID" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = updateTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid task update" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const patch: Partial<typeof projectTasks.$inferInsert> = { ...d };
    if (d.status === "Completed") patch.completionPct = 100;
    if (d.status === "Todo" && d.completionPct === undefined) patch.completionPct = 0;

    const [updated] = await db
      .update(projectTasks)
      .set(patch)
      .where(eq(projectTasks.id, taskId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    return NextResponse.json({ task: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update task");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("projects", "delete");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const taskId = parsePositiveInt(id);
  if (!taskId) {
    return NextResponse.json({ error: "Invalid task ID" }, { status: 400 });
  }

  try {
    const [deleted] = await db
      .delete(projectTasks)
      .where(eq(projectTasks.id, taskId))
      .returning();
    if (!deleted) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete task");
  }
}
