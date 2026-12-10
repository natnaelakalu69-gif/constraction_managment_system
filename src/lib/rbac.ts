import type { ModulePermission, RolePermissions } from "@/db/schema";

export const APP_MODULES = [
  { key: "dashboard", label: "Dashboard" },
  { key: "projects", label: "Projects & Tasks" },
  { key: "inventory", label: "Inventory & Materials" },
  { key: "procurement", label: "Procurement & Suppliers" },
  { key: "employees", label: "Employees & Departments" },
  { key: "attendance", label: "Attendance" },
  { key: "finance", label: "Finance, Expenses & Payroll" },
  { key: "equipment", label: "Equipment" },
  { key: "reports", label: "Reports & Analytics" },
  { key: "users", label: "Users & Permissions" },
  { key: "settings", label: "System Settings" },
] as const;

export type AppModuleKey = (typeof APP_MODULES)[number]["key"];
export type PermissionAction = "read" | "write" | "delete";

const FULL: ModulePermission = { read: true, write: true, delete: true };
const RW: ModulePermission = { read: true, write: true, delete: false };
const RO: ModulePermission = { read: true, write: false, delete: false };
const NONE: ModulePermission = { read: false, write: false, delete: false };

export const DEFAULT_ROLE_DEFINITIONS: Array<{
  name: string;
  description: string;
  permissions: RolePermissions;
}> = [
  {
    name: "Super Admin",
    description: "Full system control across all modules, users, and settings",
    permissions: {
      dashboard: FULL,
      projects: FULL,
      inventory: FULL,
      procurement: FULL,
      employees: FULL,
      attendance: FULL,
      finance: FULL,
      equipment: FULL,
      reports: FULL,
      users: FULL,
      settings: FULL,
    },
  },
  {
    name: "Project Manager",
    description: "Project monitoring, tasks, site equipment, and progress reports",
    permissions: {
      dashboard: RO,
      projects: FULL,
      inventory: RW,
      procurement: RW,
      employees: RO,
      attendance: RO,
      finance: RO,
      equipment: RW,
      reports: RW,
      users: NONE,
      settings: NONE,
    },
  },
  {
    name: "HR Manager",
    description: "Employees, daily labor workers, departments, attendance, and payroll",
    permissions: {
      dashboard: RO,
      projects: RO,
      inventory: NONE,
      procurement: NONE,
      employees: FULL,
      attendance: FULL,
      finance: RW,
      equipment: NONE,
      reports: RW,
      users: NONE,
      settings: NONE,
    },
  },
  {
    name: "Store Manager",
    description: "Inventory registration, stock-in/out, material requests, and alerts",
    permissions: {
      dashboard: RO,
      projects: RO,
      inventory: FULL,
      procurement: RW,
      employees: NONE,
      attendance: NONE,
      finance: NONE,
      equipment: RW,
      reports: RO,
      users: NONE,
      settings: NONE,
    },
  },
  {
    name: "Finance Manager",
    description: "Project budgets, daily expenses, payments, payroll, and financial reports",
    permissions: {
      dashboard: RO,
      projects: RO,
      inventory: RO,
      procurement: RW,
      employees: RO,
      attendance: RO,
      finance: FULL,
      equipment: RO,
      reports: FULL,
      users: NONE,
      settings: NONE,
    },
  },
  {
    name: "Procurement Officer",
    description: "Supplier directory, purchase orders, and material sourcing",
    permissions: {
      dashboard: RO,
      projects: RO,
      inventory: RW,
      procurement: FULL,
      employees: NONE,
      attendance: NONE,
      finance: RO,
      equipment: RO,
      reports: RO,
      users: NONE,
      settings: NONE,
    },
  },
  {
    name: "Site Engineer",
    description: "On-site construction progress, task updates, attendance, and material requests",
    permissions: {
      dashboard: RO,
      projects: RW,
      inventory: RW,
      procurement: RO,
      employees: RO,
      attendance: RW,
      finance: NONE,
      equipment: RW,
      reports: RO,
      users: NONE,
      settings: NONE,
    },
  },
  {
    name: "Viewer",
    description: "Read-only access to authorized dashboards and reports",
    permissions: {
      dashboard: RO,
      projects: RO,
      inventory: RO,
      procurement: RO,
      employees: NONE,
      attendance: RO,
      finance: NONE,
      equipment: RO,
      reports: RO,
      users: NONE,
      settings: NONE,
    },
  },
];

export function hasPermission(
  permissions: RolePermissions | undefined | null,
  moduleKey: AppModuleKey,
  action: PermissionAction = "read"
): boolean {
  if (!permissions) return false;
  const mod = permissions[moduleKey];
  if (!mod) return false;
  return Boolean(mod[action]);
}
