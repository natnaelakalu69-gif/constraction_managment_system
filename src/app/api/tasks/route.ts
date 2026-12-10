import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { employees, projectTasks } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

const taskSchema = z.object({
  projectId: z.coerce.number().int().positive("Project is required"),
  title: z.string().trim().min(2, "Task title is required").max(200),
  description: z.string().trim().max(800).optional().default(""),
  assigneeEmployeeId: z.coerce.number().int().positive().nullable().optional(),
  assigneeName: z.string().trim().max(120).optional().default(""),
  priority: z.enum(["Low", "Medium", "High", "Critical"]).default("Medium"),
  status: z.enum(["Todo", "In Progress", "Review", "Completed"]).default("Todo"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid due date required"),
  completionPct: z.coerce.number().int().min(0).max(100).default(0),
});

export async function POST(req: NextRequest) {
  const auth = await requirePermission("projects", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = taskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid task data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    let assigneeName = d.assigneeName || "Unassigned";
    if (d.assigneeEmployeeId) {
      const [emp] = await db
        .select({ fullName: employees.fullName })
        .from(employees)
        .where(eq(employees.id, d.assigneeEmployeeId))
        .limit(1);
      if (emp) assigneeName = emp.fullName;
    }

    const [created] = await db
      .insert(projectTasks)
      .values({
        projectId: d.projectId,
        title: d.title,
        description: d.description,
        assigneeEmployeeId: d.assigneeEmployeeId ?? null,
        assigneeName,
        priority: d.priority,
        status: d.status,
        dueDate: d.dueDate,
        completionPct: d.status === "Completed" ? 100 : d.completionPct,
      })
      .returning();

    return NextResponse.json({ task: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create task");
  }
}
