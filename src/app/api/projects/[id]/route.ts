import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { projects, users } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { parsePositiveInt } from "@/lib/format";

const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  clientName: z.string().trim().max(150).optional(),
  location: z.string().trim().min(2).max(160).optional(),
  managerId: z.coerce.number().int().positive().nullable().optional(),
  managerName: z.string().trim().max(120).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  completionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(["Planning", "Active", "On Hold", "Completed"]).optional(),
  progress: z.coerce.number().int().min(0).max(100).optional(),
  budget: z.coerce.number().min(0).optional(),
  description: z.string().trim().max(1000).optional(),
  imageUrl: z.string().trim().max(255).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("projects", "read");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const projectId = parsePositiveInt(id);
  if (!projectId) {
    return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
  }

  try {
    const [row] = await db
      .select()
      .from(projects)
      .where(eq(projects.id, projectId))
      .limit(1);
    if (!row) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ project: row });
  } catch (error) {
    return handleApiError(error, "Failed to fetch project");
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("projects", "write");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const projectId = parsePositiveInt(id);
  if (!projectId) {
    return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = updateProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const patch: Partial<typeof projects.$inferInsert> = { updatedAt: new Date() };
    if (d.name !== undefined) patch.name = d.name;
    if (d.clientName !== undefined) patch.clientName = d.clientName;
    if (d.location !== undefined) patch.location = d.location;
    if (d.startDate !== undefined) patch.startDate = d.startDate;
    if (d.completionDate !== undefined) patch.completionDate = d.completionDate;
    if (d.status !== undefined) patch.status = d.status;
    if (d.progress !== undefined) patch.progress = d.progress;
    if (d.status === "Completed") patch.progress = 100;
    if (d.budget !== undefined) patch.budget = d.budget.toFixed(2);
    if (d.description !== undefined) patch.description = d.description;
    if (d.imageUrl !== undefined) patch.imageUrl = d.imageUrl;

    if (d.managerId !== undefined) {
      patch.managerId = d.managerId;
      if (d.managerId) {
        const [mgr] = await db
          .select({ name: users.name })
          .from(users)
          .where(eq(users.id, d.managerId))
          .limit(1);
        if (mgr) patch.managerName = mgr.name;
      } else if (d.managerName !== undefined) {
        patch.managerName = d.managerName || "Unassigned";
      }
    } else if (d.managerName !== undefined) {
      patch.managerName = d.managerName;
    }

    const [updated] = await db
      .update(projects)
      .set(patch)
      .where(eq(projects.id, projectId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ project: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update project");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("projects", "delete");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const projectId = parsePositiveInt(id);
  if (!projectId) {
    return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
  }

  try {
    const [deleted] = await db
      .delete(projects)
      .where(eq(projects.id, projectId))
      .returning();
    if (!deleted) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id: projectId });
  } catch (error) {
    return handleApiError(error, "Failed to delete project");
  }
}
