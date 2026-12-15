import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  boolean,
  timestamp,
  date,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export type ModulePermission = {
  read: boolean;
  write: boolean;
  delete: boolean;
};

export type RolePermissions = Record<string, ModulePermission>;

// 1. Roles (RBAC)
export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description").notNull().default(""),
  permissions: jsonb("permissions").$type<RolePermissions>().notNull().default({}),
  isSystem: boolean("is_system").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 2. Users
export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    username: text("username").notNull().unique(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    roleId: integer("role_id")
      .references(() => roles.id, { onDelete: "restrict" })
      .notNull(),
    phone: text("phone").default(""),
    jobTitle: text("job_title").default(""),
    isActive: boolean("is_active").notNull().default(true),
    lastLoginAt: timestamp("last_login_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("users_role_idx").on(t.roleId)]
);

// 3. Departments & Production Lines
export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull().unique(),
  description: text("description").default(""),
  headName: text("head_name").default(""),
  location: text("location").default("Headquarters"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 4. Projects
export const projects = pgTable(
  "projects",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    clientName: text("client_name").notNull().default(""),
    location: text("location").notNull(),
    managerId: integer("manager_id").references(() => users.id, {
      onDelete: "set null",
    }),
    managerName: text("manager_name").notNull().default("Unassigned"),
    startDate: date("start_date").notNull(),
    completionDate: date("completion_date").notNull(),
    status: text("status").notNull().default("Active"), // Planning | Active | On Hold | Completed
    progress: integer("progress").notNull().default(0),
    budget: numeric("budget", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    description: text("description").default(""),
    imageUrl: text("image_url").default("/images/project-tower.svg"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("projects_status_idx").on(t.status)]
);

// 5. Employees & Workers
export const employees = pgTable(
  "employees",
  {
    id: serial("id").primaryKey(),
    workerId: text("worker_id").notNull().unique(),
    fullName: text("full_name").notNull(),
    departmentId: integer("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    projectId: integer("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    jobPosition: text("job_position").notNull(),
    employmentType: text("employment_type").notNull().default("Permanent"), // Permanent | Contract | Day Labor
    status: text("status").notNull().default("Active"), // Active | On Leave | Terminated
    phone: text("phone").notNull().default(""),
    email: text("email").default(""),
    address: text("address").default(""),
    monthlySalary: numeric("monthly_salary", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    dailyRate: numeric("daily_rate", { precision: 10, scale: 2 })
      .notNull()
      .default("0"),
    hireDate: date("hire_date").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("employees_dept_idx").on(t.departmentId),
    index("employees_project_idx").on(t.projectId),
  ]
);

// 6. Project Tasks
export const projectTasks = pgTable(
  "project_tasks",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    title: text("title").notNull(),
    description: text("description").default(""),
    assigneeEmployeeId: integer("assignee_employee_id").references(
      () => employees.id,
      { onDelete: "set null" }
    ),
    assigneeName: text("assignee_name").default("Unassigned"),
    priority: text("priority").notNull().default("Medium"), // Low | Medium | High | Critical
    status: text("status").notNull().default("Todo"), // Todo | In Progress | Review | Completed
    dueDate: date("due_date").notNull(),
    completionPct: integer("completion_pct").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("project_tasks_project_idx").on(t.projectId)]
);

// 7. Attendance
export const attendance = pgTable(
  "attendance",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .references(() => employees.id, { onDelete: "cascade" })
      .notNull(),
    projectId: integer("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    date: date("date").notNull(),
    status: text("status").notNull().default("Present"), // Present | Absent | Late | Half Day
    checkIn: text("check_in").default("07:30"),
    checkOut: text("check_out").default("16:30"),
    overtimeHours: numeric("overtime_hours", { precision: 5, scale: 2 })
      .notNull()
      .default("0"),
    isDayLabor: boolean("is_day_labor").notNull().default(false),
    notes: text("notes").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("attendance_employee_date_uq").on(t.employeeId, t.date),
    index("attendance_date_idx").on(t.date),
  ]
);

// 8. Suppliers
export const suppliers = pgTable("suppliers", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  contactPerson: text("contact_person").notNull().default(""),
  category: text("category").notNull().default("General Materials"),
  phone: text("phone").notNull().default(""),
  email: text("email").default(""),
  address: text("address").default(""),
  taxId: text("tax_id").default(""),
  rating: integer("rating").notNull().default(4),
  status: text("status").notNull().default("Active"), // Active | Inactive
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 9. Materials
export const materials = pgTable(
  "materials",
  {
    id: serial("id").primaryKey(),
    sku: text("sku").notNull().unique(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    unit: text("unit").notNull(), // Bags | Tons | Cubic Meters | Pieces | Meters | Liters
    currentStock: numeric("current_stock", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    minStockLevel: numeric("min_stock_level", { precision: 12, scale: 2 })
      .notNull()
      .default("10"),
    unitCost: numeric("unit_cost", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    supplierId: integer("supplier_id").references(() => suppliers.id, {
      onDelete: "set null",
    }),
    warehouseLocation: text("warehouse_location").default("Main Yard A"),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("materials_category_idx").on(t.category)]
);

// 10. Inventory Transactions (Stock-In / Stock-Out / Usage by Project)
export const inventoryTransactions = pgTable(
  "inventory_transactions",
  {
    id: serial("id").primaryKey(),
    materialId: integer("material_id")
      .references(() => materials.id, { onDelete: "cascade" })
      .notNull(),
    projectId: integer("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    type: text("type").notNull(), // STOCK_IN | STOCK_OUT | ADJUSTMENT
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
    unitCost: numeric("unit_cost", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    totalCost: numeric("total_cost", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    referenceNo: text("reference_no").default(""),
    performedBy: text("performed_by").default("System"),
    notes: text("notes").default(""),
    transactionDate: date("transaction_date").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("inv_tx_material_idx").on(t.materialId),
    index("inv_tx_project_idx").on(t.projectId),
  ]
);

// 11. Material Requests
export const materialRequests = pgTable("material_requests", {
  id: serial("id").primaryKey(),
  requestNo: text("request_no").notNull().unique(),
  projectId: integer("project_id")
    .references(() => projects.id, { onDelete: "cascade" })
    .notNull(),
  materialId: integer("material_id")
    .references(() => materials.id, { onDelete: "cascade" })
    .notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
  requestedBy: text("requested_by").notNull(),
  neededByDate: date("needed_by_date").notNull(),
  priority: text("priority").notNull().default("Normal"), // Low | Normal | Urgent
  status: text("status").notNull().default("Pending"), // Pending | Approved | Fulfilled | Rejected
  notes: text("notes").default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 12. Purchase Orders
export const purchaseOrders = pgTable(
  "purchase_orders",
  {
    id: serial("id").primaryKey(),
    poNumber: text("po_number").notNull().unique(),
    supplierId: integer("supplier_id")
      .references(() => suppliers.id, { onDelete: "cascade" })
      .notNull(),
    projectId: integer("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    materialId: integer("material_id").references(() => materials.id, {
      onDelete: "set null",
    }),
    itemDescription: text("item_description").notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).notNull(),
    status: text("status").notNull().default("Draft"), // Draft | Submitted | Approved | Received | Cancelled
    orderDate: date("order_date").notNull(),
    expectedDate: date("expected_date").notNull(),
    notes: text("notes").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("po_supplier_idx").on(t.supplierId)]
);

// 13. Equipment
export const equipment = pgTable("equipment", {
  id: serial("id").primaryKey(),
  assetCode: text("asset_code").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(), // Heavy Machinery | Cranes | Concrete | Transport | Power Tools
  model: text("model").default(""),
  serialNumber: text("serial_number").default(""),
  status: text("status").notNull().default("Available"), // Available | Allocated | Maintenance | Retired
  projectId: integer("project_id").references(() => projects.id, {
    onDelete: "set null",
  }),
  operatorName: text("operator_name").default(""),
  usageHours: numeric("usage_hours", { precision: 10, scale: 1 })
    .notNull()
    .default("0"),
  dailyCost: numeric("daily_cost", { precision: 10, scale: 2 })
    .notNull()
    .default("0"),
  purchaseDate: date("purchase_date"),
  lastMaintenanceDate: date("last_maintenance_date"),
  nextMaintenanceDate: date("next_maintenance_date"),
  notes: text("notes").default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 14. Equipment Maintenance Records
export const equipmentMaintenance = pgTable("equipment_maintenance", {
  id: serial("id").primaryKey(),
  equipmentId: integer("equipment_id")
    .references(() => equipment.id, { onDelete: "cascade" })
    .notNull(),
  serviceType: text("service_type").notNull(), // Preventive | Repair | Inspection | Overhaul
  description: text("description").notNull(),
  cost: numeric("cost", { precision: 12, scale: 2 }).notNull().default("0"),
  performedBy: text("performed_by").notNull().default("Fleet Workshop"),
  serviceDate: date("service_date").notNull(),
  nextDueDate: date("next_due_date"),
  status: text("status").notNull().default("Completed"), // Scheduled | In Progress | Completed
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 15. Expenses
export const expenses = pgTable(
  "expenses",
  {
    id: serial("id").primaryKey(),
    expenseNo: text("expense_no").notNull().unique(),
    projectId: integer("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    category: text("category").notNull(), // Material | Labor | Equipment | Subcontractor | Overhead
    description: text("description").notNull(),
    vendorName: text("vendor_name").default(""),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    paidAmount: numeric("paid_amount", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    expenseDate: date("expense_date").notNull(),
    status: text("status").notNull().default("Pending"), // Pending | Approved | Partial | Paid
    receiptRef: text("receipt_ref").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("expenses_project_idx").on(t.projectId),
    index("expenses_category_idx").on(t.category),
  ]
);

// 16. Payments
export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    paymentNo: text("payment_no").notNull().unique(),
    projectId: integer("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    expenseId: integer("expense_id").references(() => expenses.id, {
      onDelete: "set null",
    }),
    direction: text("direction").notNull().default("Outgoing"), // Incoming | Outgoing
    partyName: text("party_name").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    paymentMethod: text("payment_method").notNull().default("Bank Transfer"), // Bank Transfer | Check | Cash | Card
    referenceNo: text("reference_no").default(""),
    paymentDate: date("payment_date").notNull(),
    status: text("status").notNull().default("Completed"), // Completed | Pending | Failed
    notes: text("notes").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("payments_project_idx").on(t.projectId)]
);

// 17. Payroll Records
export const payrollRecords = pgTable(
  "payroll_records",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .references(() => employees.id, { onDelete: "cascade" })
      .notNull(),
    periodMonth: text("period_month").notNull(), // YYYY-MM
    daysPresent: integer("days_present").notNull().default(0),
    daysLate: integer("days_late").notNull().default(0),
    overtimeHours: numeric("overtime_hours", { precision: 6, scale: 2 })
      .notNull()
      .default("0"),
    basePay: numeric("base_pay", { precision: 12, scale: 2 }).notNull(),
    overtimePay: numeric("overtime_pay", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    deductions: numeric("deductions", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    netPay: numeric("net_pay", { precision: 12, scale: 2 }).notNull(),
    status: text("status").notNull().default("Draft"), // Draft | Approved | Paid
    paidDate: date("paid_date"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("payroll_emp_month_uq").on(t.employeeId, t.periodMonth),
  ]
);

// 18. Project Reports (Saved Snapshots)
export const projectReports = pgTable("project_reports", {
  id: serial("id").primaryKey(),
  reportCode: text("report_code").notNull().unique(),
  title: text("title").notNull(),
  reportType: text("report_type").notNull(), // Project | Inventory | Attendance | Financial | Worker
  projectId: integer("project_id").references(() => projects.id, {
    onDelete: "set null",
  }),
  periodLabel: text("period_label").notNull(),
  summary: text("summary").default(""),
  metricsJson: jsonb("metrics_json")
    .$type<Record<string, string | number>>()
    .notNull()
    .default({}),
  generatedBy: text("generated_by").notNull().default("System"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 19. Notifications
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  type: text("type").notNull().default("info"), // info | warning | alert | success
  module: text("module").notNull().default("dashboard"),
  link: text("link").default("/"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 20. Company Settings
export const companySettings = pgTable("company_settings", {
  id: serial("id").primaryKey(),
  companyName: text("company_name")
    .notNull()
    .default("BuildCore Construction Group"),
  tagline: text("tagline")
    .notNull()
    .default("Commercial, Civil & Infrastructure Contracting"),
  registrationNo: text("registration_no").default("CON-2024-88412"),
  address: text("address").default("1400 Meridian Tower, Suite 900, Austin, TX"),
  phone: text("phone").default("+1 (512) 555-0194"),
  email: text("email").default("operations@buildcore.io"),
  website: text("website").default("https://buildcore.io"),
  currency: text("currency").notNull().default("ETB"),
  currencySymbol: text("currency_symbol").notNull().default("ETB "),
  fiscalYearStart: text("fiscal_year_start").notNull().default("January"),
  standardWorkHours: integer("standard_work_hours").notNull().default(8),
  overtimeMultiplier: numeric("overtime_multiplier", {
    precision: 4,
    scale: 2,
  })
    .notNull()
    .default("1.50"),
  lowStockAlertsEnabled: boolean("low_stock_alerts_enabled")
    .notNull()
    .default(true),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
