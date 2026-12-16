"use client";
import { tr } from "@/lib/i18n";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  MapPin,
  Calendar,
  User,
  Pencil,
  Trash2,
  CheckSquare,
  Building2,
  Eye,
  LayoutGrid,
  List,
} from "lucide-react";
import { useSession } from "@/components/AppShell";
import {
  AccessDenied,
  EmptyState,
  KpiCard,
  LoadingSkeleton,
  Modal,
  PageHeader,
  StatusBadge,
  ToastBanner,
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputCls,
  labelCls,
} from "@/components/ui";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  todayIsoDate,
} from "@/lib/format";
import { projectImageSrc } from "@/lib/images";

interface ProjectRow {
  id: number;
  code: string;
  name: string;
  clientName: string;
  location: string;
  managerId: number | null;
  managerName: string;
  startDate: string;
  completionDate: string;
  status: "Planning" | "Active" | "On Hold" | "Completed";
  progress: number;
  budget: string;
  budgetNum: number;
  spentNum: number;
  description: string | null;
  imageUrl: string | null;
  taskCount: number;
  completedTasks: number;
  workerCount: number;
  equipmentCount: number;
  materialUsageCost: number;
}

interface TaskRow {
  id: number;
  projectId: number;
  title: string;
  description: string | null;
  assigneeEmployeeId: number | null;
  assigneeName: string | null;
  priority: "Low" | "Medium" | "High" | "Critical";
  status: "Todo" | "In Progress" | "Review" | "Completed";
  dueDate: string;
  completionPct: number;
}

interface ManagerOpt {
  id: number;
  name: string;
  jobTitle: string | null;
}

interface EmployeeOpt {
  id: number;
  fullName: string;
  jobPosition: string;
}

const IMAGE_OPTIONS = [
  { label: "Commercial Tower", value: "/images/project-tower.svg" },
  { label: "Bridge / Infrastructure", value: "/images/project-bridge.svg" },
  { label: "Logistics / Complex", value: "/images/project-complex.svg" },
  { label: "Medical / Civic Campus", value: "/images/project-hospital.svg" },
];

export default function ProjectsPage() {
  const { can, currencySymbol: sym } = useSession();
  const canRead = can("projects", "read");
  const canWrite = can("projects", "write");
  const canDelete = can("projects", "delete");

  const [tab, setTab] = useState<"projects" | "tasks">("projects");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [managers, setManagers] = useState<ManagerOpt[]>([]);
  const [employees, setEmployees] = useState<EmployeeOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [taskProjectFilter, setTaskProjectFilter] = useState("All");
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [projectModal, setProjectModal] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectRow | null>(null);
  const [selectedProject, setSelectedProject] = useState<ProjectRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    code: "",
    name: "",
    clientName: "",
    location: "",
    managerId: "",
    startDate: todayIsoDate(),
    completionDate: "2026-12-31",
    status: "Active" as ProjectRow["status"],
    progress: 0,
    budget: "1000000",
    description: "",
    imageUrl: "/images/project-tower.svg",
  });

  const [taskModal, setTaskModal] = useState(false);
  const [taskForm, setTaskForm] = useState({
    projectId: "",
    title: "",
    description: "",
    assigneeEmployeeId: "",
    priority: "Medium" as TaskRow["priority"],
    status: "Todo" as TaskRow["status"],
    dueDate: todayIsoDate(),
    completionPct: 0,
  });

  const loadData = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch("/api/projects");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load projects");
      setProjects(data.projects ?? []);
      setTasks(data.tasks ?? []);
      setManagers(data.managers ?? []);
      setEmployees(data.employees ?? []);
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Load error",
      });
    } finally {
      setLoading(false);
    }
  }, [canRead]);

  useEffect(() => {
    queueMicrotask(() => void loadData());
  }, [loadData]);

  if (!canRead) return <AccessDenied moduleName="Projects & Tasks" />;
  if (loading) return <LoadingSkeleton />;

  function openCreateProject() {
    setEditingProject(null);
    setForm({
      code: "",
      name: "",
      clientName: "",
      location: "",
      managerId: managers[0] ? String(managers[0].id) : "",
      startDate: todayIsoDate(),
      completionDate: "2027-03-31",
      status: "Active",
      progress: 0,
      budget: "1500000",
      description: "",
      imageUrl: "/images/project-tower.svg",
    });
    setProjectModal(true);
  }

  function openEditProject(p: ProjectRow) {
    setEditingProject(p);
    setForm({
      code: p.code,
      name: p.name,
      clientName: p.clientName || "",
      location: p.location,
      managerId: p.managerId ? String(p.managerId) : "",
      startDate: p.startDate,
      completionDate: p.completionDate,
      status: p.status,
      progress: p.progress,
      budget: String(p.budgetNum),
      description: p.description || "",
      imageUrl: projectImageSrc(p.imageUrl),
    });
    setProjectModal(true);
  }

  async function saveProject(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        managerId: form.managerId ? Number(form.managerId) : null,
        progress: Number(form.progress),
        budget: Number(form.budget),
      };
      const url = editingProject
        ? `/api/projects/${editingProject.id}`
        : "/api/projects";
      const res = await fetch(url, {
        method: editingProject ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setProjectModal(false);
      setToast({
        type: "success",
        message: editingProject
          ? "Project updated successfully."
          : "New project created.",
      });
      await loadData();
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to save project",
      });
    } finally {
      setSaving(false);
    }
  }

  async function deleteProject(id: number, name: string) {
    if (!confirm(`Delete project "${name}"? This also removes its tasks.`)) return;
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setToast({ type: "error", message: data.error || "Delete failed" });
      return;
    }
    setToast({ type: "success", message: "Project deleted." });
    setSelectedProject(null);
    await loadData();
  }

  async function quickProgressUpdate(p: ProjectRow, nextProgress: number) {
    const nextStatus =
      nextProgress === 100
        ? "Completed"
        : p.status === "Completed"
        ? "Active"
        : p.status;
    const res = await fetch(`/api/projects/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ progress: nextProgress, status: nextStatus }),
    });
    if (res.ok) {
      setToast({ type: "success", message: `Updated progress to ${nextProgress}%.` });
      await loadData();
      setSelectedProject((prev) =>
        prev && prev.id === p.id
          ? { ...prev, progress: nextProgress, status: nextStatus }
          : prev
      );
    }
  }

  function openCreateTask(defaultProjectId?: number) {
    setTaskForm({
      projectId: defaultProjectId
        ? String(defaultProjectId)
        : projects[0]
        ? String(projects[0].id)
        : "",
      title: "",
      description: "",
      assigneeEmployeeId: employees[0] ? String(employees[0].id) : "",
      priority: "Medium",
      status: "Todo",
      dueDate: todayIsoDate(),
      completionPct: 0,
    });
    setTaskModal(true);
  }

  async function saveTask(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...taskForm,
          projectId: Number(taskForm.projectId),
          assigneeEmployeeId: taskForm.assigneeEmployeeId
            ? Number(taskForm.assigneeEmployeeId)
            : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add task");
      setTaskModal(false);
      setToast({ type: "success", message: "Project task added." });
      await loadData();
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Error creating task",
      });
    } finally {
      setSaving(false);
    }
  }

  async function updateTaskStatus(taskId: number, status: TaskRow["status"]) {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadData();
      setToast({ type: "success", message: `Task marked as ${status}.` });
    }
  }

  async function deleteTask(taskId: number) {
    const res = await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
    if (res.ok) {
      await loadData();
      setToast({ type: "success", message: "Task deleted." });
    }
  }

  const projectMap = new Map(projects.map((p) => [p.id, p.name]));

  const filteredProjects = projects.filter((p) => {
    const matchesStatus = statusFilter === "All" || p.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.code.toLowerCase().includes(q) ||
      p.location.toLowerCase().includes(q) ||
      p.managerName.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const filteredTasks = tasks.filter((t) => {
    const matchesProj =
      taskProjectFilter === "All" || String(t.projectId) === taskProjectFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      t.title.toLowerCase().includes(q) ||
      (t.assigneeName || "").toLowerCase().includes(q);
    return matchesProj && matchesSearch;
  });

  const activeCount = projects.filter((p) => p.status === "Active").length;
  const completedCount = projects.filter((p) => p.status === "Completed").length;
  const totalBudget = projects.reduce((s, p) => s + p.budgetNum, 0);
  const avgProgress =
    projects.length > 0
      ? Math.round(projects.reduce((s, p) => s + p.progress, 0) / projects.length)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Projects & Tasks")}
        subtitle={tr("Manage construction sites, project managers, timelines, progress tracking, and task deadlines.")}
        actions={
          canWrite ? (
            <>
              <button
                type="button"
                onClick={() => openCreateTask()}
                className={btnSecondary}
              >
                <CheckSquare className="h-4 w-4 text-amber-600" />
                
                {tr("Add Task")}
              </button>
              <button
                type="button"
                onClick={openCreateProject}
                className={btnPrimary}
              >
                <Plus className="h-4 w-4" />
                
                {tr("New Project")}
              </button>
            </>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title={tr("Total Projects")}
          value={projects.length}
          subtitle={`${activeCount} active · ${completedCount} completed`}
          icon={<Building2 className="h-5 w-5" />}
          tone="amber"
        />
        <KpiCard
          title={tr("Portfolio Budget")}
          value={formatCompactCurrency(totalBudget, sym)}
          subtitle={tr("Approved total contract value")}
          icon={<Calendar className="h-5 w-5" />}
          tone="slate"
        />
        <KpiCard
          title={tr("Average Progress")}
          value={`${avgProgress}%`}
          subtitle={tr("Across all registered sites")}
          icon={<CheckSquare className="h-5 w-5" />}
          tone="emerald"
        />
        <KpiCard
          title={tr("Scheduled Tasks")}
          value={tasks.length}
          subtitle={`${tasks.filter((t) => t.status === "Completed").length} completed`}
          icon={<User className="h-5 w-5" />}
          tone="sky"
        />
      </div>

      {/* Tabs + Controls */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setTab("projects")}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === "projects"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              
              {tr("Projects (")}{projects.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("tasks")}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === "tasks"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              
              {tr("Tasks & Deadlines (")}{tasks.length})
            </button>
          </div>

          {tab === "projects" ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {["All", "Active", "Planning", "On Hold", "Completed"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full px-3 py-1 text-xs font-medium border transition cursor-pointer ${
                    statusFilter === st
                      ? "border-amber-600 bg-amber-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          ) : (
            <select
              value={taskProjectFilter}
              onChange={(e) => setTaskProjectFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="All">{tr("All Projects")}</option>
              {projects.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === "projects" ? "Search projects, location..." : "Search tasks..."
              }
              className={`${inputCls} pl-9 py-1.5`}
            />
          </div>
          {tab === "projects" && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`rounded-md p-1.5 cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-slate-900 text-white"
                    : "text-slate-500 hover:text-slate-800"
                }`}
                aria-label={tr("Grid view")}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`rounded-md p-1.5 cursor-pointer ${
                  viewMode === "table"
                    ? "bg-slate-900 text-white"
                    : "text-slate-500 hover:text-slate-800"
                }`}
                aria-label={tr("Table view")}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Projects Tab */}
      {tab === "projects" &&
        (filteredProjects.length === 0 ? (
          <EmptyState
            title={tr("No matching projects")}
            description={tr("Try adjusting your search or status filter, or register a new construction project.")}
            action={
              canWrite ? (
                <button
                  type="button"
                  onClick={openCreateProject}
                  className={btnPrimary}
                >
                  <Plus className="h-4 w-4" />  {tr("Create Project")}
                </button>
              ) : undefined
            }
          />
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredProjects.map((p) => (
              <div
                key={p.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition hover:border-slate-300 hover:shadow-md"
              >
                <div className="relative h-40 overflow-hidden bg-slate-900">
                  <img
                    src={projectImageSrc(p.imageUrl)}
                    alt={p.name}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
                  <div className="absolute left-3 top-3 rounded-md bg-slate-900/80 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs tabular-nums">
                    {p.code}
                  </div>
                  <div className="absolute right-3 top-3">
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <h3 className="truncate text-base font-bold">{p.name}</h3>
                    <p className="flex items-center gap-1 text-xs text-slate-200 truncate">
                      <MapPin className="h-3 w-3 shrink-0" /> {p.location}
                    </p>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4 space-y-4">
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <p className="text-slate-400">{tr("Project Manager")}</p>
                        <p className="font-semibold text-slate-800 truncate">
                          {p.managerName}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">{tr("Target Completion")}</p>
                        <p className="font-semibold text-slate-800 tabular-nums">
                          {formatDate(p.completionDate)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">{tr("Budget")}</p>
                        <p className="font-semibold text-slate-900 tabular-nums">
                          {formatCompactCurrency(p.budgetNum, sym)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">{tr("Actual Spend")}</p>
                        <p className="font-semibold text-amber-700 tabular-nums">
                          {formatCompactCurrency(p.spentNum, sym)}
                        </p>
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-600">{tr("Progress")}</span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {p.progress}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            p.progress === 100 ? "bg-emerald-500" : "bg-amber-500"
                          }`}
                          style={{ width: `${p.progress}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-xs text-slate-500 tabular-nums">
                      {p.workerCount}  {tr("workers ·")} {p.completedTasks}/{p.taskCount}  {tr("tasks")}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedProject(p)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                        title={tr("View details")}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => openEditProject(p)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 hover:text-amber-700 cursor-pointer"
                          title={tr("Edit project")}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => deleteProject(p.id, p.name)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title={tr("Delete project")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">{tr("Project")}</th>
                  <th className="px-4 py-3">{tr("Location")}</th>
                  <th className="px-4 py-3">{tr("Manager")}</th>
                  <th className="px-4 py-3">{tr("Timeline")}</th>
                  <th className="px-4 py-3">{tr("Status")}</th>
                  <th className="px-4 py-3">{tr("Progress")}</th>
                  <th className="px-4 py-3 text-right">{tr("Budget")}</th>
                  <th className="px-4 py-3 text-right">{tr("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProjects.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500 tabular-nums">{p.code}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{p.location}</td>
                    <td className="px-4 py-3 text-slate-700">{p.managerName}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDate(p.startDate)} – {formatDate(p.completionDate)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3 w-36">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-amber-500"
                            style={{ width: `${p.progress}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold tabular-nums">
                          {p.progress}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatCurrency(p.budgetNum, sym)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedProject(p)}
                        className="mr-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        
                        {tr("View")}
                      </button>
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => openEditProject(p)}
                          className="mr-2 text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                        >
                          
                          {tr("Edit")}
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => deleteProject(p.id, p.name)}
                          className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                        >
                          
                          {tr("Delete")}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

      {/* Tasks Tab */}
      {tab === "tasks" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{tr("Task")}</th>
                <th className="px-4 py-3">{tr("Project")}</th>
                <th className="px-4 py-3">{tr("Assignee")}</th>
                <th className="px-4 py-3">{tr("Priority")}</th>
                <th className="px-4 py-3">{tr("Due Date")}</th>
                <th className="px-4 py-3">{tr("Status")}</th>
                {canDelete && <th className="px-4 py-3 text-right">{tr("Action")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTasks.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{t.title}</p>
                    {t.description ? (
                      <p className="text-xs text-slate-500 line-clamp-1">
                        {t.description}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {projectMap.get(t.projectId) ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {t.assigneeName || "Unassigned"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={t.priority} />
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-slate-600 whitespace-nowrap">
                    {formatDate(t.dueDate)}
                  </td>
                  <td className="px-4 py-3">
                    {canWrite ? (
                      <select
                        value={t.status}
                        onChange={(e) =>
                          updateTaskStatus(t.id, e.target.value as TaskRow["status"])
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
                      >
                        <option value="Todo">{tr("Todo")}</option>
                        <option value="In Progress">{tr("In Progress")}</option>
                        <option value="Review">{tr("Review")}</option>
                        <option value="Completed">{tr("Completed")}</option>
                      </select>
                    ) : (
                      <StatusBadge status={t.status} />
                    )}
                  </td>
                  {canDelete && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => deleteTask(t.id)}
                        className={btnDanger}
                      >
                        
                        {tr("Delete")}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Project Modal */}
      <Modal
        open={projectModal}
        title={editingProject ? "Edit Project" : "Create New Project"}
        subtitle={tr("Enter site details, manager assignment, timeline, and approved budget.")}
        onClose={() => setProjectModal(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={saveProject} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Project Name *")}</label>
              <input
                required
                className={inputCls}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Highland Tech Campus"
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Project Code (Auto if blank)")}</label>
              <input
                className={inputCls}
                disabled={Boolean(editingProject)}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="PRJ-2026-09"
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Location *")}</label>
              <input
                required
                className={inputCls}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Austin, TX"
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Client / Owner")}</label>
              <input
                className={inputCls}
                value={form.clientName}
                onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                placeholder={tr("Client organization name")}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Project Manager")}</label>
              <select
                className={inputCls}
                value={form.managerId}
                onChange={(e) => setForm({ ...form, managerId: e.target.value })}
              >
                <option value="">{tr("Unassigned")}</option>
                {managers.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    {m.name} ({m.jobTitle || "Staff"})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Approved Budget (")}{sym})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                className={inputCls}
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Start Date *")}</label>
              <input
                type="date"
                required
                className={inputCls}
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Completion Date *")}</label>
              <input
                type="date"
                required
                className={inputCls}
                value={form.completionDate}
                onChange={(e) =>
                  setForm({ ...form, completionDate: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Status")}</label>
              <select
                className={inputCls}
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as ProjectRow["status"],
                  })
                }
              >
                <option value="Planning">{tr("Planning")}</option>
                <option value="Active">{tr("Active")}</option>
                <option value="On Hold">{tr("On Hold")}</option>
                <option value="Completed">{tr("Completed")}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Site Cover Image")}</label>
              <select
                className={inputCls}
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              >
                {IMAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {tr(opt.label)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>
              
              {tr("Progress Completion:")} {form.progress}%
            </label>
            <input
              type="range"
              min={0}
              max={100}
              value={form.progress}
              onChange={(e) =>
                setForm({ ...form, progress: Number(e.target.value) })
              }
              className="w-full accent-amber-600"
            />
          </div>

          <div>
            <label className={labelCls}>{tr("Scope & Description")}</label>
            <textarea
              rows={3}
              className={inputCls}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder={tr("Key deliverables, structural scope, or site notes...")}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setProjectModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving
                ? "Saving..."
                : editingProject
                ? "Save Changes"
                : "Create Project"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Project Detail Modal */}
      <Modal
        open={Boolean(selectedProject)}
        title={selectedProject?.name ?? "Project Details"}
        subtitle={
          selectedProject
            ? `${selectedProject.code} · ${selectedProject.location}`
            : undefined
        }
        onClose={() => setSelectedProject(null)}
        maxWidth="max-w-2xl"
      >
        {selectedProject && (
          <div className="space-y-5">
            <img
              src={projectImageSrc(selectedProject.imageUrl)}
              alt={selectedProject.name}
              className="h-44 w-full rounded-xl object-cover border border-slate-200"
            />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                <p className="text-[11px] text-slate-500">{tr("Status")}</p>
                <div className="mt-1">
                  <StatusBadge status={selectedProject.status} />
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                <p className="text-[11px] text-slate-500">{tr("Budget")}</p>
                <p className="mt-1 text-sm font-bold tabular-nums">
                  {formatCompactCurrency(selectedProject.budgetNum, sym)}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                <p className="text-[11px] text-slate-500">{tr("Total Spent")}</p>
                <p className="mt-1 text-sm font-bold text-amber-700 tabular-nums">
                  {formatCompactCurrency(selectedProject.spentNum, sym)}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                <p className="text-[11px] text-slate-500">{tr("Material Issued")}</p>
                <p className="mt-1 text-sm font-bold tabular-nums">
                  {formatCompactCurrency(selectedProject.materialUsageCost, sym)}
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-600">
              {selectedProject.description || "No description provided."}
            </p>

            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{tr("Quick Progress Update")}</span>
                <span className="tabular-nums text-amber-700">
                  {selectedProject.progress}{tr("% Complete")}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all"
                  style={{ width: `${selectedProject.progress}%` }}
                />
              </div>
              {canWrite && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[25, 50, 75, 90, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => quickProgressUpdate(selectedProject, pct)}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-amber-500 hover:bg-amber-50 cursor-pointer tabular-nums"
                    >
                      
                      {tr("Set")} {pct}%
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  
                  {tr("Assigned Tasks")}
                </h3>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => {
                      const id = selectedProject.id;
                      setSelectedProject(null);
                      openCreateTask(id);
                    }}
                    className="text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                  >
                    
                    {tr("+ Add Task")}
                  </button>
                )}
              </div>
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {tasks.filter((t) => t.projectId === selectedProject.id).length ===
                0 ? (
                  <p className="p-4 text-xs text-slate-500">
                    
                    {tr("No tasks scheduled for this project yet.")}
                  </p>
                ) : (
                  tasks
                    .filter((t) => t.projectId === selectedProject.id)
                    .map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-800">{t.title}</p>
                          <p className="text-slate-500">
                            {t.assigneeName}  {tr("· Due")} {formatDate(t.dueDate)}
                          </p>
                        </div>
                        <StatusBadge status={t.status} />
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Task Modal */}
      <Modal
        open={taskModal}
        title={tr("Schedule Project Task")}
        onClose={() => setTaskModal(false)}
      >
        <form onSubmit={saveTask} className="space-y-4">
          <div>
            <label className={labelCls}>{tr("Project *")}</label>
            <select
              required
              className={inputCls}
              value={taskForm.projectId}
              onChange={(e) =>
                setTaskForm({ ...taskForm, projectId: e.target.value })
              }
            >
              <option value="">{tr("Select project")}</option>
              {projects.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{tr("Task Title *")}</label>
            <input
              required
              className={inputCls}
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              placeholder="e.g., Foundation slab rebar inspection"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Assign Worker / Engineer")}</label>
              <select
                className={inputCls}
                value={taskForm.assigneeEmployeeId}
                onChange={(e) =>
                  setTaskForm({ ...taskForm, assigneeEmployeeId: e.target.value })
                }
              >
                <option value="">{tr("Unassigned")}</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={String(emp.id)}>
                    {emp.fullName} ({emp.jobPosition})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Due Date *")}</label>
              <input
                type="date"
                required
                className={inputCls}
                value={taskForm.dueDate}
                onChange={(e) =>
                  setTaskForm({ ...taskForm, dueDate: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Priority")}</label>
              <select
                className={inputCls}
                value={taskForm.priority}
                onChange={(e) =>
                  setTaskForm({
                    ...taskForm,
                    priority: e.target.value as TaskRow["priority"],
                  })
                }
              >
                <option value="Low">{tr("Low")}</option>
                <option value="Medium">{tr("Medium")}</option>
                <option value="High">{tr("High")}</option>
                <option value="Critical">{tr("Critical")}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Initial Status")}</label>
              <select
                className={inputCls}
                value={taskForm.status}
                onChange={(e) =>
                  setTaskForm({
                    ...taskForm,
                    status: e.target.value as TaskRow["status"],
                  })
                }
              >
                <option value="Todo">{tr("Todo")}</option>
                <option value="In Progress">{tr("In Progress")}</option>
                <option value="Review">{tr("Review")}</option>
                <option value="Completed">{tr("Completed")}</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{tr("Notes")}</label>
            <textarea
              rows={2}
              className={inputCls}
              value={taskForm.description}
              onChange={(e) =>
                setTaskForm({ ...taskForm, description: e.target.value })
              }
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setTaskModal(false)}
              className={btnSecondary}
            >
              
              {tr("Cancel")}
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? "Saving..." : "Create Task"}
            </button>
          </div>
        </form>
      </Modal>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
