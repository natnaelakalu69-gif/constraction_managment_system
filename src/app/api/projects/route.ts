import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  employees,
  equipment,
  expenses,
  inventoryTransactions,
  materials,
  projects,
  projectTasks,
  users,
} from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { generateCode, handleApiError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

const projectSchema = z.object({
  code: z.string().trim().max(40).optional(),
  name: z.string().trim().min(2, "Project name is required").max(160),
  clientName: z.string().trim().max(150).optional().default(""),
  location: z.string().trim().min(2, "Location is required").max(160),
  managerId: z.coerce.number().int().positive().nullable().optional(),
  managerName: z.string().trim().max(120).optional().default(""),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid start date required"),
  completionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Valid completion date required"),
  status: z.enum(["Planning", "Active", "On Hold", "Completed"]).default("Active"),
  progress: z.coerce.number().int().min(0).max(100).default(0),
  budget: z.coerce.number().min(0).default(0),
  description: z.string().trim().max(1000).optional().default(""),
  imageUrl: z.string().trim().max(255).optional().default("/images/project-tower.svg"),
});

export async function GET() {
  const auth = await requirePermission("projects", "read");
  if (auth.error) return auth.error;

  try {
    const [allProjects, allTasks, allExpenses, allEmployees, allEquipment, allManagers, usageRows] =
      await Promise.all([
        db.select().from(projects).orderBy(desc(projects.createdAt)),
        db.select().from(projectTasks).orderBy(projectTasks.dueDate),
        db.select().from(expenses),
        db
          .select({
            id: employees.id,
            fullName: employees.fullName,
            projectId: employees.projectId,
            jobPosition: employees.jobPosition,
          })
          .from(employees),
        db
          .select({
            id: equipment.id,
            name: equipment.name,
            assetCode: equipment.assetCode,
            projectId: equipment.projectId,
            status: equipment.status,
          })
          .from(equipment),
        db
          .select({
            id: users.id,
            name: users.name,
            jobTitle: users.jobTitle,
          })
          .from(users)
          .where(eq(users.isActive, true)),
        db
          .select({
            projectId: inventoryTransactions.projectId,
            materialName: materials.name,
            unit: materials.unit,
            quantity: inventoryTransactions.quantity,
            totalCost: inventoryTransactions.totalCost,
            transactionDate: inventoryTransactions.transactionDate,
            type: inventoryTransactions.type,
          })
          .from(inventoryTransactions)
          .innerJoin(materials, eq(inventoryTransactions.materialId, materials.id))
          .where(eq(inventoryTransactions.type, "STOCK_OUT")),
      ]);

    const enriched = allProjects.map((p) => {
      const pTasks = allTasks.filter((t) => t.projectId === p.id);
      const pExpenses = allExpenses.filter((e) => e.projectId === p.id);
      const spent = pExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const workerCount = allEmployees.filter((e) => e.projectId === p.id).length;
      const equipmentCount = allEquipment.filter((e) => e.projectId === p.id).length;
      const completedTasks = pTasks.filter((t) => t.status === "Completed").length;
      const materialUsageCost = usageRows
        .filter((u) => u.projectId === p.id)
        .reduce((sum, u) => sum + Number(u.totalCost || 0), 0);

      return {
        ...p,
        budgetNum: Number(p.budget || 0),
        spentNum: Number(spent.toFixed(2)),
        taskCount: pTasks.length,
        completedTasks,
        workerCount,
        equipmentCount,
        materialUsageCost: Number(materialUsageCost.toFixed(2)),
      };
    });

    return NextResponse.json({
      projects: enriched,
      tasks: allTasks,
      managers: allManagers,
      employees: allEmployees,
      materialUsage: usageRows,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load projects");
  }
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission("projects", "write");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = projectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid project data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    let managerName = d.managerName || "Unassigned";
    if (d.managerId) {
      const [mgr] = await db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, d.managerId))
        .limit(1);
      if (mgr) managerName = mgr.name;
    }

    const code = d.code && d.code.length > 0 ? d.code : generateCode("PRJ");
    const allowedImages = [
      "/images/project-tower.svg",
      "/images/project-bridge.svg",
      "/images/project-complex.svg",
      "/images/project-hospital.svg",
    ];
    const imageUrl = allowedImages.includes(d.imageUrl)
      ? d.imageUrl
      : "/images/project-tower.svg";

    const [created] = await db
      .insert(projects)
      .values({
        code,
        name: d.name,
        clientName: d.clientName,
        location: d.location,
        managerId: d.managerId ?? null,
        managerName,
        startDate: d.startDate,
        completionDate: d.completionDate,
        status: d.status,
        progress: d.status === "Completed" ? 100 : d.progress,
        budget: d.budget.toFixed(2),
        description: d.description,
        imageUrl,
      })
      .returning();

    return NextResponse.json({ project: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create project");
  }
}
