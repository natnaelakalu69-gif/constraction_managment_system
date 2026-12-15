import "dotenv/config";
import bcrypt from "bcryptjs";
import { count } from "drizzle-orm";
import { db, pool } from "./index";
import {
  roles,
  users,
  departments,
  projects,
  employees,
  projectTasks,
  attendance,
  suppliers,
  materials,
  inventoryTransactions,
  materialRequests,
  purchaseOrders,
  equipment,
  equipmentMaintenance,
  expenses,
  payments,
  payrollRecords,
  projectReports,
  notifications,
  companySettings,
} from "./schema";
import { DEFAULT_ROLE_DEFINITIONS } from "../lib/rbac";

function offsetDate(daysAgo: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

export async function seedDatabase() {
  console.log("Seeding BuildCore Construction Management System database...");

  // 1. Roles
  for (const r of DEFAULT_ROLE_DEFINITIONS) {
    await db
      .insert(roles)
      .values({
        name: r.name,
        description: r.description,
        permissions: r.permissions,
        isSystem: true,
      })
      .onConflictDoNothing({ target: roles.name });
  }
  const allRoles = await db.select().from(roles);
  const roleMap = new Map(allRoles.map((r) => [r.name, r.id]));

  // 2. Users (one per key role so RBAC can be tested directly)
  const defaultHash = await bcrypt.hash("Admin@1234", 10);
  const demoUsers = [
    {
      name: "Marcus Vance",
      username: "admin",
      email: "admin@buildcore.io",
      role: "Super Admin",
      phone: "+1 (512) 555-0101",
      jobTitle: "Chief Operations Officer",
    },
    {
      name: "Elena Rostova",
      username: "pm",
      email: "pm@buildcore.io",
      role: "Project Manager",
      phone: "+1 (512) 555-0102",
      jobTitle: "Senior Project Manager",
    },
    {
      name: "David Chen",
      username: "hr",
      email: "hr@buildcore.io",
      role: "HR Manager",
      phone: "+1 (512) 555-0103",
      jobTitle: "HR & Workforce Lead",
    },
    {
      name: "Sarah Al-Mansoor",
      username: "store",
      email: "store@buildcore.io",
      role: "Store Manager",
      phone: "+1 (512) 555-0104",
      jobTitle: "Central Warehouse Manager",
    },
    {
      name: "Robert Okafor",
      username: "finance",
      email: "finance@buildcore.io",
      role: "Finance Manager",
      phone: "+1 (512) 555-0105",
      jobTitle: "Director of Finance",
    },
    {
      name: "Clara Jensen",
      username: "procurement",
      email: "procurement@buildcore.io",
      role: "Procurement Officer",
      phone: "+1 (512) 555-0106",
      jobTitle: "Lead Procurement Specialist",
    },
    {
      name: "Mateo Silva",
      username: "engineer",
      email: "engineer@buildcore.io",
      role: "Site Engineer",
      phone: "+1 (512) 555-0107",
      jobTitle: "Field Structural Engineer",
    },
    {
      name: "Hannah Brooks",
      username: "viewer",
      email: "viewer@buildcore.io",
      role: "Viewer",
      phone: "+1 (512) 555-0108",
      jobTitle: "Client Auditor",
    },
  ];

  for (const u of demoUsers) {
    const roleId = roleMap.get(u.role);
    if (!roleId) continue;
    await db
      .insert(users)
      .values({
        name: u.name,
        username: u.username,
        email: u.email,
        passwordHash: defaultHash,
        roleId,
        phone: u.phone,
        jobTitle: u.jobTitle,
        isActive: true,
      })
      .onConflictDoNothing({ target: users.email });
  }
  const allUsers = await db.select().from(users);
  const pmUser = allUsers.find((u) => u.email === "pm@buildcore.io") ?? allUsers[0];
  const adminUser =
    allUsers.find((u) => u.email === "admin@buildcore.io") ?? allUsers[0];
  const engUser =
    allUsers.find((u) => u.email === "engineer@buildcore.io") ?? allUsers[0];

  // 3. Company Settings
  const [{ value: settingsCount }] = await db
    .select({ value: count() })
    .from(companySettings);
  if (settingsCount === 0) {
    await db.insert(companySettings).values({
      companyName: "BuildCore Construction Group",
      tagline: "Commercial, Civil & Infrastructure Contracting",
      registrationNo: "CON-2024-88412",
      address: "1400 Meridian Tower, Suite 900, Austin, TX 78701",
      phone: "+1 (512) 555-0194",
      email: "operations@buildcore.io",
      website: "https://buildcore.io",
      currency: "ETB",
      currencySymbol: "ETB ",
      fiscalYearStart: "January",
      standardWorkHours: 8,
      overtimeMultiplier: "1.50",
      lowStockAlertsEnabled: true,
    });
  }

  // 4. Departments
  const deptData = [
    {
      code: "DEPT-CIV",
      name: "Civil & Structural",
      description: "Foundations, reinforced concrete, framing, and structural steel",
      headName: "Mateo Silva",
      location: "Field Operations",
    },
    {
      code: "DEPT-MEP",
      name: "MEP & Electrical",
      description: "Mechanical, HVAC, high-voltage electrical, and plumbing systems",
      headName: "Priya Nair",
      location: "Technical Wing B",
    },
    {
      code: "DEPT-EQP",
      name: "Heavy Fleet & Rigging",
      description: "Crane operations, earthmoving machinery, and fleet maintenance",
      headName: "Carlos Mendez",
      location: "Central Equipment Yard",
    },
    {
      code: "DEPT-LOG",
      name: "Warehouse & Logistics",
      description: "Material staging, inventory control, and site dispatch",
      headName: "Sarah Al-Mansoor",
      location: "Main Yard A",
    },
    {
      code: "DEPT-HSE",
      name: "Safety & Quality (HSE)",
      description: "OSHA compliance, quality assurance testing, and site inspections",
      headName: "Grace Osei",
      location: "Headquarters",
    },
    {
      code: "DEPT-FIN",
      name: "Finishing & Masonry",
      description: "Curtain walls, masonry, drywall, glazing, and interior finishes",
      headName: "Tomasz Kowalski",
      location: "Field Operations",
    },
  ];
  for (const d of deptData) {
    await db
      .insert(departments)
      .values(d)
      .onConflictDoNothing({ target: departments.code });
  }
  const allDepts = await db.select().from(departments);
  const deptMap = new Map(allDepts.map((d) => [d.code, d.id]));

  // 5. Projects
  const projectData = [
    {
      code: "PRJ-2026-01",
      name: "Skyline Meridian Tower",
      clientName: "Meridian Real Estate Partners",
      location: "Downtown Austin, TX",
      managerId: pmUser?.id ?? null,
      managerName: "Elena Rostova",
      startDate: "2025-06-15",
      completionDate: "2026-11-30",
      status: "Active",
      progress: 72,
      budget: "4850000.00",
      description:
        "28-story commercial glass-and-steel office tower with 3-level underground parking deck and LEED Gold curtain wall.",
      imageUrl: "/images/project-tower.svg",
    },
    {
      code: "PRJ-2026-02",
      name: "Colorado River Overpass",
      clientName: "Central Texas Transit Authority",
      location: "East Riverside, TX",
      managerId: adminUser?.id ?? null,
      managerName: "Marcus Vance",
      startDate: "2025-09-01",
      completionDate: "2027-02-15",
      status: "Active",
      progress: 48,
      budget: "3600000.00",
      description:
        "Four-lane post-tensioned concrete and steel viaduct bridge spanning 420 meters with pedestrian walkways.",
      imageUrl: "/images/project-bridge.svg",
    },
    {
      code: "PRJ-2026-03",
      name: "Oakridge Logistics Hub",
      clientName: "Apex Freight & Supply Co.",
      location: "Round Rock, TX",
      managerId: engUser?.id ?? null,
      managerName: "Mateo Silva",
      startDate: "2025-11-10",
      completionDate: "2026-08-20",
      status: "Active",
      progress: 84,
      budget: "2150000.00",
      description:
        "180,000 sq ft tilt-wall distribution center featuring 24 loading docks, automated racking slabs, and solar roof prep.",
      imageUrl: "/images/project-complex.svg",
    },
    {
      code: "PRJ-2026-04",
      name: "St. Jude Medical Pavilion",
      clientName: "Regional Health Network",
      location: "Cedar Park, TX",
      managerId: pmUser?.id ?? null,
      managerName: "Elena Rostova",
      startDate: "2026-02-01",
      completionDate: "2027-06-30",
      status: "Planning",
      progress: 18,
      budget: "5400000.00",
      description:
        "Outpatient surgical and diagnostic center with seismic foundation isolation, precast concrete facade, and cleanroom HVAC.",
      imageUrl: "/images/project-hospital.svg",
    },
    {
      code: "PRJ-2025-08",
      name: "Westlake Civic Plaza",
      clientName: "City of Westlake Hills",
      location: "Westlake, TX",
      managerId: pmUser?.id ?? null,
      managerName: "Elena Rostova",
      startDate: "2024-08-01",
      completionDate: "2025-12-18",
      status: "Completed",
      progress: 100,
      budget: "1680000.00",
      description:
        "Municipal public plaza, amphitheater, structural canopy, and stormwater retention promenade.",
      imageUrl: "/images/project-complex.svg",
    },
    {
      code: "PRJ-2025-11",
      name: "Harborview Solar Substation",
      clientName: "LoneStar Grid Corp",
      location: "Georgetown, TX",
      managerId: adminUser?.id ?? null,
      managerName: "Marcus Vance",
      startDate: "2025-10-05",
      completionDate: "2026-09-10",
      status: "On Hold",
      progress: 34,
      budget: "1240000.00",
      description:
        "138kV substation concrete pads, control building, and perimeter security fencing awaiting utility switchgear permit.",
      imageUrl: "/images/project-tower.svg",
    },
  ];
  for (const p of projectData) {
    await db
      .insert(projects)
      .values(p)
      .onConflictDoNothing({ target: projects.code });
  }
  const allProjects = await db.select().from(projects);
  const projMap = new Map(allProjects.map((p) => [p.code, p.id]));

  // 6. Employees & Workers (Permanent, Contract, Day Labor)
  const empData = [
    {
      workerId: "WRK-1001",
      fullName: "Mateo Silva",
      dept: "DEPT-CIV",
      proj: "PRJ-2026-01",
      jobPosition: "Senior Structural Engineer",
      employmentType: "Permanent",
      status: "Active",
      phone: "+1 (512) 555-0201",
      email: "m.silva@buildcore.io",
      address: "412 Congress Ave, Austin, TX",
      monthlySalary: "7800.00",
      dailyRate: "355.00",
      hireDate: "2022-03-14",
    },
    {
      workerId: "WRK-1002",
      fullName: "Priya Nair",
      dept: "DEPT-MEP",
      proj: "PRJ-2026-01",
      jobPosition: "Lead MEP Supervisor",
      employmentType: "Permanent",
      status: "Active",
      phone: "+1 (512) 555-0202",
      email: "p.nair@buildcore.io",
      address: "808 Lamar Blvd, Austin, TX",
      monthlySalary: "7200.00",
      dailyRate: "328.00",
      hireDate: "2022-07-01",
    },
    {
      workerId: "WRK-1003",
      fullName: "Carlos Mendez",
      dept: "DEPT-EQP",
      proj: "PRJ-2026-02",
      jobPosition: "Tower Crane Operator",
      employmentType: "Permanent",
      status: "Active",
      phone: "+1 (512) 555-0203",
      email: "c.mendez@buildcore.io",
      address: "1904 Riverside Dr, Austin, TX",
      monthlySalary: "6400.00",
      dailyRate: "290.00",
      hireDate: "2021-11-12",
    },
    {
      workerId: "WRK-1004",
      fullName: "Grace Osei",
      dept: "DEPT-HSE",
      proj: "PRJ-2026-01",
      jobPosition: "HSE Safety Inspector",
      employmentType: "Permanent",
      status: "Active",
      phone: "+1 (512) 555-0204",
      email: "g.osei@buildcore.io",
      address: "221 Burnet Rd, Austin, TX",
      monthlySalary: "5900.00",
      dailyRate: "268.00",
      hireDate: "2023-02-20",
    },
    {
      workerId: "WRK-1005",
      fullName: "Tomasz Kowalski",
      dept: "DEPT-FIN",
      proj: "PRJ-2026-03",
      jobPosition: "Masonry Foreman",
      employmentType: "Permanent",
      status: "Active",
      phone: "+1 (512) 555-0205",
      email: "t.kowalski@buildcore.io",
      address: "550 Gattis School Rd, Round Rock, TX",
      monthlySalary: "5600.00",
      dailyRate: "255.00",
      hireDate: "2023-05-08",
    },
    {
      workerId: "WRK-1006",
      fullName: "Liam O'Connor",
      dept: "DEPT-CIV",
      proj: "PRJ-2026-02",
      jobPosition: "Concrete Finisher Lead",
      employmentType: "Contract",
      status: "Active",
      phone: "+1 (512) 555-0206",
      email: "l.oconnor@buildcore.io",
      address: "940 Manor Rd, Austin, TX",
      monthlySalary: "5100.00",
      dailyRate: "235.00",
      hireDate: "2024-04-15",
    },
    {
      workerId: "WRK-1007",
      fullName: "Amina Hassan",
      dept: "DEPT-LOG",
      proj: "PRJ-2026-03",
      jobPosition: "Inventory Coordinator",
      employmentType: "Permanent",
      status: "Active",
      phone: "+1 (512) 555-0207",
      email: "a.hassan@buildcore.io",
      address: "1105 Parmer Ln, Austin, TX",
      monthlySalary: "4800.00",
      dailyRate: "218.00",
      hireDate: "2023-09-11",
    },
    {
      workerId: "WRK-1008",
      fullName: "Devon Carter",
      dept: "DEPT-MEP",
      proj: "PRJ-2026-04",
      jobPosition: "Commercial Electrician",
      employmentType: "Contract",
      status: "Active",
      phone: "+1 (512) 555-0208",
      email: "d.carter@buildcore.io",
      address: "305 Lakeline Blvd, Cedar Park, TX",
      monthlySalary: "5400.00",
      dailyRate: "245.00",
      hireDate: "2024-08-01",
    },
    {
      workerId: "WRK-1009",
      fullName: "Kenji Takahashi",
      dept: "DEPT-EQP",
      proj: "PRJ-2026-02",
      jobPosition: "Excavator Operator",
      employmentType: "Permanent",
      status: "On Leave",
      phone: "+1 (512) 555-0209",
      email: "k.takahashi@buildcore.io",
      address: "712 Oltorf St, Austin, TX",
      monthlySalary: "5750.00",
      dailyRate: "260.00",
      hireDate: "2022-10-03",
    },
    {
      workerId: "WRK-1010",
      fullName: "Rafael Morales",
      dept: "DEPT-CIV",
      proj: "PRJ-2026-01",
      jobPosition: "Rebar & Steel Fixer",
      employmentType: "Day Labor",
      status: "Active",
      phone: "+1 (512) 555-0210",
      email: "",
      address: "2810 Cesar Chavez, Austin, TX",
      monthlySalary: "0.00",
      dailyRate: "195.00",
      hireDate: "2025-09-18",
    },
    {
      workerId: "WRK-1011",
      fullName: "Samuel Bekele",
      dept: "DEPT-CIV",
      proj: "PRJ-2026-02",
      jobPosition: "Formwork Carpenter",
      employmentType: "Day Labor",
      status: "Active",
      phone: "+1 (512) 555-0211",
      email: "",
      address: "1602 Airport Blvd, Austin, TX",
      monthlySalary: "0.00",
      dailyRate: "210.00",
      hireDate: "2025-10-02",
    },
    {
      workerId: "WRK-1012",
      fullName: "Victor Alvarez",
      dept: "DEPT-FIN",
      proj: "PRJ-2026-03",
      jobPosition: "General Site Laborer",
      employmentType: "Day Labor",
      status: "Active",
      phone: "+1 (512) 555-0212",
      email: "",
      address: "420 Palm Valley Blvd, Round Rock, TX",
      monthlySalary: "0.00",
      dailyRate: "165.00",
      hireDate: "2025-11-15",
    },
    {
      workerId: "WRK-1013",
      fullName: "Noah Lindholm",
      dept: "DEPT-MEP",
      proj: "PRJ-2026-01",
      jobPosition: "HVAC Duct Technician",
      employmentType: "Permanent",
      status: "Active",
      phone: "+1 (512) 555-0213",
      email: "n.lindholm@buildcore.io",
      address: "640 Anderson Ln, Austin, TX",
      monthlySalary: "5300.00",
      dailyRate: "240.00",
      hireDate: "2024-01-22",
    },
    {
      workerId: "WRK-1014",
      fullName: "Daniel Boateng",
      dept: "DEPT-LOG",
      proj: "PRJ-2026-04",
      jobPosition: "Site Rigger & Helper",
      employmentType: "Day Labor",
      status: "Active",
      phone: "+1 (512) 555-0214",
      email: "",
      address: "910 Bell Blvd, Cedar Park, TX",
      monthlySalary: "0.00",
      dailyRate: "180.00",
      hireDate: "2026-01-12",
    },
  ];
  for (const e of empData) {
    await db
      .insert(employees)
      .values({
        workerId: e.workerId,
        fullName: e.fullName,
        departmentId: deptMap.get(e.dept) ?? null,
        projectId: projMap.get(e.proj) ?? null,
        jobPosition: e.jobPosition,
        employmentType: e.employmentType,
        status: e.status,
        phone: e.phone,
        email: e.email,
        address: e.address,
        monthlySalary: e.monthlySalary,
        dailyRate: e.dailyRate,
        hireDate: e.hireDate,
      })
      .onConflictDoNothing({ target: employees.workerId });
  }
  const allEmployees = await db.select().from(employees);

  // 7. Project Tasks
  const [{ value: taskCount }] = await db
    .select({ value: count() })
    .from(projectTasks);
  if (taskCount === 0 && allProjects.length > 0) {
    const p1 = projMap.get("PRJ-2026-01")!;
    const p2 = projMap.get("PRJ-2026-02")!;
    const p3 = projMap.get("PRJ-2026-03")!;
    const p4 = projMap.get("PRJ-2026-04")!;
    await db.insert(projectTasks).values([
      {
        projectId: p1,
        title: "Pour Level 22-24 post-tensioned floor slabs",
        description: "Coordinate ready-mix pump trucks and rebar inspection sign-off.",
        assigneeEmployeeId: allEmployees[0]?.id ?? null,
        assigneeName: "Mateo Silva",
        priority: "Critical",
        status: "In Progress",
        dueDate: offsetDate(-7),
        completionPct: 75,
      },
      {
        projectId: p1,
        title: "Install curtain wall glazing panels (Floors 12-18)",
        description: "Weatherproofing seal check and crane hoisting window.",
        assigneeEmployeeId: allEmployees[4]?.id ?? null,
        assigneeName: "Tomasz Kowalski",
        priority: "High",
        status: "In Progress",
        dueDate: offsetDate(-14),
        completionPct: 60,
      },
      {
        projectId: p1,
        title: "Main electrical riser and transformer testing",
        description: "MEP rough-in completion through core shaft B.",
        assigneeEmployeeId: allEmployees[1]?.id ?? null,
        assigneeName: "Priya Nair",
        priority: "High",
        status: "Completed",
        dueDate: offsetDate(4),
        completionPct: 100,
      },
      {
        projectId: p2,
        title: "Pier 4 drilled shaft rebar cage placement",
        description: "Heavy crane lift with geotechnical verification.",
        assigneeEmployeeId: allEmployees[2]?.id ?? null,
        assigneeName: "Carlos Mendez",
        priority: "Critical",
        status: "In Progress",
        dueDate: offsetDate(-5),
        completionPct: 50,
      },
      {
        projectId: p2,
        title: "West abutment formwork and curing",
        description: "Apply curing compound and monitor cylinder strength.",
        assigneeEmployeeId: allEmployees[5]?.id ?? null,
        assigneeName: "Liam O'Connor",
        priority: "Medium",
        status: "Review",
        dueDate: offsetDate(-2),
        completionPct: 90,
      },
      {
        projectId: p3,
        title: "Loading dock levelers & overhead door commissioning",
        description: "Install hydraulic dock plates for bays 1 through 24.",
        assigneeEmployeeId: allEmployees[4]?.id ?? null,
        assigneeName: "Tomasz Kowalski",
        priority: "Medium",
        status: "In Progress",
        dueDate: offsetDate(-10),
        completionPct: 85,
      },
      {
        projectId: p3,
        title: "Fire suppression sprinkler hydrostatic test",
        description: "Final pressure verification before municipal sign-off.",
        assigneeEmployeeId: allEmployees[3]?.id ?? null,
        assigneeName: "Grace Osei",
        priority: "High",
        status: "Completed",
        dueDate: offsetDate(2),
        completionPct: 100,
      },
      {
        projectId: p4,
        title: "Site grading and deep foundation excavation",
        description: "Excavate utility trenching and install erosion control.",
        assigneeEmployeeId: allEmployees[7]?.id ?? null,
        assigneeName: "Devon Carter",
        priority: "High",
        status: "Todo",
        dueDate: offsetDate(-20),
        completionPct: 15,
      },
    ]);
  }

  // 8. Attendance (Today + past 6 days)
  const [{ value: attCount }] = await db.select({ value: count() }).from(attendance);
  if (attCount === 0 && allEmployees.length > 0) {
    const records: Array<typeof attendance.$inferInsert> = [];
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const dateStr = offsetDate(dayOffset);
      for (let i = 0; i < allEmployees.length; i++) {
        const emp = allEmployees[i];
        let status = "Present";
        let checkIn = "07:25";
        let checkOut = "16:30";
        let overtime = "0.00";
        let notes = "";

        if (emp.status === "On Leave") {
          status = "Absent";
          checkIn = "";
          checkOut = "";
          notes = "Approved leave";
        } else if (dayOffset === 0 && i === 11) {
          status = "Late";
          checkIn = "08:40";
          checkOut = "16:30";
          notes = "Traffic delay on I-35";
        } else if (dayOffset === 0 && i === 13) {
          status = "Absent";
          checkIn = "";
          checkOut = "";
          notes = "Unscheduled absence";
        } else if (dayOffset === 0 && i === 5) {
          status = "Late";
          checkIn = "08:12";
          checkOut = "17:30";
          overtime = "1.00";
          notes = "Material pickup en route";
        } else if ((i + dayOffset) % 9 === 0 && dayOffset > 0) {
          status = "Late";
          checkIn = "08:20";
        } else if ((i + dayOffset) % 13 === 0 && dayOffset > 0) {
          status = "Absent";
          checkIn = "";
          checkOut = "";
        } else if ((i + dayOffset) % 3 === 0) {
          overtime = "2.00";
          checkOut = "18:30";
          notes = "Concrete pour shift extension";
        } else if ((i + dayOffset) % 4 === 0) {
          overtime = "1.50";
          checkOut = "18:00";
        }

        records.push({
          employeeId: emp.id,
          projectId: emp.projectId,
          date: dateStr,
          status,
          checkIn,
          checkOut,
          overtimeHours: overtime,
          isDayLabor: emp.employmentType === "Day Labor",
          notes,
        });
      }
    }
    await db
      .insert(attendance)
      .values(records)
      .onConflictDoNothing({ target: [attendance.employeeId, attendance.date] });
  }

  // 9. Suppliers
  const supData = [
    {
      code: "SUP-101",
      name: "Titan Cement & Aggregates",
      contactPerson: "Richard Hale",
      category: "Cement & Concrete",
      phone: "+1 (512) 555-0301",
      email: "orders@titancement.example",
      address: "4800 Industrial Blvd, Buda, TX",
      taxId: "TX-74-901234",
      rating: 5,
      status: "Active",
    },
    {
      code: "SUP-102",
      name: "Apex Structural Steel Corp",
      contactPerson: "Monica Lin",
      category: "Steel & Rebar",
      phone: "+1 (713) 555-0302",
      email: "sales@apexsteel.example",
      address: "9200 Port Rd, Houston, TX",
      taxId: "TX-74-882190",
      rating: 5,
      status: "Active",
    },
    {
      code: "SUP-103",
      name: "LoneStar Lumber & Formwork",
      contactPerson: "Greg Peterson",
      category: "Timber & Formwork",
      phone: "+1 (512) 555-0303",
      email: "dispatch@lonestarlumber.example",
      address: "1520 Hwy 290, Manor, TX",
      taxId: "TX-74-663412",
      rating: 4,
      status: "Active",
    },
    {
      code: "SUP-104",
      name: "VoltLine Electrical Supply",
      contactPerson: "Nadia Karim",
      category: "MEP & Electrical",
      phone: "+1 (512) 555-0304",
      email: "commercial@voltline.example",
      address: "3100 Braker Ln, Austin, TX",
      taxId: "TX-74-419822",
      rating: 4,
      status: "Active",
    },
    {
      code: "SUP-105",
      name: "ClearView Architectural Glass",
      contactPerson: "Julian Weber",
      category: "Finishing & Glazing",
      phone: "+1 (214) 555-0305",
      email: "projects@clearviewglass.example",
      address: "6100 Stemmons Fwy, Dallas, TX",
      taxId: "TX-74-552098",
      rating: 5,
      status: "Active",
    },
    {
      code: "SUP-106",
      name: "SafeGuard Site & PPE Co.",
      contactPerson: "Angela Torres",
      category: "Safety & Hardware",
      phone: "+1 (512) 555-0306",
      email: "orders@safeguardppe.example",
      address: "880 Research Blvd, Austin, TX",
      taxId: "TX-74-330917",
      rating: 4,
      status: "Active",
    },
  ];
  for (const s of supData) {
    await db
      .insert(suppliers)
      .values(s)
      .onConflictDoNothing({ target: suppliers.code });
  }
  const allSuppliers = await db.select().from(suppliers);
  const supMap = new Map(allSuppliers.map((s) => [s.code, s.id]));

  // 10. Materials (including deliberate low-stock items for alerts)
  const matData = [
    {
      sku: "MAT-CEM-01",
      name: "Portland Cement Type I/II (50kg)",
      category: "Cement & Concrete",
      unit: "Bags",
      currentStock: "1450.00",
      minStockLevel: "500.00",
      unitCost: "11.50",
      sup: "SUP-101",
      warehouseLocation: "Silo Bay A1",
    },
    {
      sku: "MAT-STL-02",
      name: "Deformed Steel Rebar #5 (16mm)",
      category: "Steel & Rebar",
      unit: "Tons",
      currentStock: "18.50",
      minStockLevel: "30.00",
      unitCost: "890.00",
      sup: "SUP-102",
      warehouseLocation: "Steel Rack B2",
    },
    {
      sku: "MAT-STL-03",
      name: "Structural H-Beam W14x90",
      category: "Steel & Rebar",
      unit: "Tons",
      currentStock: "64.00",
      minStockLevel: "25.00",
      unitCost: "1420.00",
      sup: "SUP-102",
      warehouseLocation: "Heavy Yard C1",
    },
    {
      sku: "MAT-AGG-04",
      name: "Crushed Granite Aggregate 20mm",
      category: "Cement & Concrete",
      unit: "Cubic Meters",
      currentStock: "320.00",
      minStockLevel: "100.00",
      unitCost: "48.00",
      sup: "SUP-101",
      warehouseLocation: "Bulk Pit 2",
    },
    {
      sku: "MAT-SND-05",
      name: "Washed Concrete River Sand",
      category: "Cement & Concrete",
      unit: "Cubic Meters",
      currentStock: "285.00",
      minStockLevel: "120.00",
      unitCost: "39.00",
      sup: "SUP-101",
      warehouseLocation: "Bulk Pit 1",
    },
    {
      sku: "MAT-TMB-06",
      name: "Marine Formwork Plywood 18mm",
      category: "Timber & Formwork",
      unit: "Sheets",
      currentStock: "85.00",
      minStockLevel: "150.00",
      unitCost: "52.00",
      sup: "SUP-103",
      warehouseLocation: "Covered Shed D",
    },
    {
      sku: "MAT-ELC-07",
      name: "Armored Copper Cable 4x25mm",
      category: "MEP & Electrical",
      unit: "Meters",
      currentStock: "1850.00",
      minStockLevel: "600.00",
      unitCost: "16.80",
      sup: "SUP-104",
      warehouseLocation: "MEP Cage E1",
    },
    {
      sku: "MAT-ELC-08",
      name: "Galvanized EMT Conduit 1-inch",
      category: "MEP & Electrical",
      unit: "Pieces",
      currentStock: "920.00",
      minStockLevel: "300.00",
      unitCost: "9.40",
      sup: "SUP-104",
      warehouseLocation: "MEP Cage E2",
    },
    {
      sku: "MAT-GLZ-09",
      name: "Double-Glazed Low-E Curtain Panel",
      category: "Finishing & Glazing",
      unit: "Pieces",
      currentStock: "24.00",
      minStockLevel: "40.00",
      unitCost: "680.00",
      sup: "SUP-105",
      warehouseLocation: "Rack F3 (Fragile)",
    },
    {
      sku: "MAT-BLK-10",
      name: "Hollow Concrete Masonry Blocks (8\")",
      category: "Masonry",
      unit: "Pieces",
      currentStock: "6200.00",
      minStockLevel: "2000.00",
      unitCost: "2.35",
      sup: "SUP-101",
      warehouseLocation: "Pallet Zone A4",
    },
    {
      sku: "MAT-PPE-11",
      name: "ANSI Class E Safety Helmets",
      category: "Safety & Hardware",
      unit: "Pieces",
      currentStock: "145.00",
      minStockLevel: "50.00",
      unitCost: "24.00",
      sup: "SUP-106",
      warehouseLocation: "Store Room 1",
    },
    {
      sku: "MAT-WTR-12",
      name: "Elastomeric Waterproofing Membrane",
      category: "Finishing & Glazing",
      unit: "Rolls",
      currentStock: "190.00",
      minStockLevel: "60.00",
      unitCost: "115.00",
      sup: "SUP-105",
      warehouseLocation: "Covered Shed D2",
    },
  ];
  for (const m of matData) {
    await db
      .insert(materials)
      .values({
        sku: m.sku,
        name: m.name,
        category: m.category,
        unit: m.unit,
        currentStock: m.currentStock,
        minStockLevel: m.minStockLevel,
        unitCost: m.unitCost,
        supplierId: supMap.get(m.sup) ?? null,
        warehouseLocation: m.warehouseLocation,
      })
      .onConflictDoNothing({ target: materials.sku });
  }
  const allMaterials = await db.select().from(materials);
  const matMap = new Map(allMaterials.map((m) => [m.sku, m.id]));

  // 11. Inventory Transactions
  const [{ value: txCount }] = await db
    .select({ value: count() })
    .from(inventoryTransactions);
  if (txCount === 0 && allMaterials.length > 0) {
    await db.insert(inventoryTransactions).values([
      {
        materialId: matMap.get("MAT-CEM-01")!,
        projectId: null,
        type: "STOCK_IN",
        quantity: "2000.00",
        unitCost: "11.50",
        totalCost: "23000.00",
        referenceNo: "GRN-2601",
        performedBy: "Sarah Al-Mansoor",
        notes: "Monthly cement replenishment from Titan Cement",
        transactionDate: offsetDate(12),
      },
      {
        materialId: matMap.get("MAT-CEM-01")!,
        projectId: projMap.get("PRJ-2026-01")!,
        type: "STOCK_OUT",
        quantity: "550.00",
        unitCost: "11.50",
        totalCost: "6325.00",
        referenceNo: "ISS-2604",
        performedBy: "Sarah Al-Mansoor",
        notes: "Issued to Level 22 slab pour crew",
        transactionDate: offsetDate(5),
      },
      {
        materialId: matMap.get("MAT-STL-02")!,
        projectId: projMap.get("PRJ-2026-02")!,
        type: "STOCK_OUT",
        quantity: "26.50",
        unitCost: "890.00",
        totalCost: "23585.00",
        referenceNo: "ISS-2607",
        performedBy: "Sarah Al-Mansoor",
        notes: "Bridge pier 4 reinforcement cage",
        transactionDate: offsetDate(3),
      },
      {
        materialId: matMap.get("MAT-TMB-06")!,
        projectId: projMap.get("PRJ-2026-02")!,
        type: "STOCK_OUT",
        quantity: "115.00",
        unitCost: "52.00",
        totalCost: "5980.00",
        referenceNo: "ISS-2609",
        performedBy: "Amina Hassan",
        notes: "West abutment formwork shutters",
        transactionDate: offsetDate(2),
      },
      {
        materialId: matMap.get("MAT-ELC-07")!,
        projectId: projMap.get("PRJ-2026-03")!,
        type: "STOCK_OUT",
        quantity: "650.00",
        unitCost: "16.80",
        totalCost: "10920.00",
        referenceNo: "ISS-2611",
        performedBy: "Sarah Al-Mansoor",
        notes: "Warehouse main feeder distribution",
        transactionDate: offsetDate(1),
      },
      {
        materialId: matMap.get("MAT-GLZ-09")!,
        projectId: projMap.get("PRJ-2026-01")!,
        type: "STOCK_OUT",
        quantity: "36.00",
        unitCost: "680.00",
        totalCost: "24480.00",
        referenceNo: "ISS-2612",
        performedBy: "Sarah Al-Mansoor",
        notes: "Floors 14-16 curtain wall installation",
        transactionDate: offsetDate(0),
      },
    ]);
  }

  // 12. Material Requests
  const reqData = [
    {
      requestNo: "MR-2026-001",
      proj: "PRJ-2026-02",
      mat: "MAT-STL-02",
      quantity: "35.00",
      requestedBy: "Mateo Silva",
      neededByDate: offsetDate(-4),
      priority: "Urgent",
      status: "Pending",
      notes: "Required for Pier 5 & 6 foundation cages next week",
    },
    {
      requestNo: "MR-2026-002",
      proj: "PRJ-2026-01",
      mat: "MAT-GLZ-09",
      quantity: "48.00",
      requestedBy: "Elena Rostova",
      neededByDate: offsetDate(-10),
      priority: "Urgent",
      status: "Approved",
      notes: "South facade floors 17-20 glazing schedule",
    },
    {
      requestNo: "MR-2026-003",
      proj: "PRJ-2026-03",
      mat: "MAT-BLK-10",
      quantity: "1200.00",
      requestedBy: "Tomasz Kowalski",
      neededByDate: offsetDate(-6),
      priority: "Normal",
      status: "Pending",
      notes: "Interior office partition blockwork",
    },
    {
      requestNo: "MR-2026-004",
      proj: "PRJ-2026-01",
      mat: "MAT-CEM-01",
      quantity: "400.00",
      requestedBy: "Mateo Silva",
      neededByDate: offsetDate(2),
      priority: "Normal",
      status: "Fulfilled",
      notes: "Delivered to Austin downtown site crane pad",
    },
  ];
  for (const r of reqData) {
    await db
      .insert(materialRequests)
      .values({
        requestNo: r.requestNo,
        projectId: projMap.get(r.proj)!,
        materialId: matMap.get(r.mat)!,
        quantity: r.quantity,
        requestedBy: r.requestedBy,
        neededByDate: r.neededByDate,
        priority: r.priority,
        status: r.status,
        notes: r.notes,
      })
      .onConflictDoNothing({ target: materialRequests.requestNo });
  }

  // 13. Purchase Orders
  const poData = [
    {
      poNumber: "PO-2026-0101",
      sup: "SUP-102",
      proj: "PRJ-2026-02",
      mat: "MAT-STL-02",
      itemDescription: "Deformed Steel Rebar #5 (16mm) - ASTM A615 Grade 60",
      quantity: "45.00",
      unitPrice: "880.00",
      totalAmount: "39600.00",
      status: "Approved",
      orderDate: offsetDate(3),
      expectedDate: offsetDate(-4),
      notes: "Urgent restock for bridge pier reinforcement",
    },
    {
      poNumber: "PO-2026-0102",
      sup: "SUP-105",
      proj: "PRJ-2026-01",
      mat: "MAT-GLZ-09",
      itemDescription: "Double-Glazed Low-E Curtain Wall Panels (1.5m x 3.2m)",
      quantity: "60.00",
      unitPrice: "675.00",
      totalAmount: "40500.00",
      status: "Submitted",
      orderDate: offsetDate(2),
      expectedDate: offsetDate(-9),
      notes: "Batch #4 for Skyline Meridian Tower",
    },
    {
      poNumber: "PO-2026-0103",
      sup: "SUP-103",
      proj: "PRJ-2026-02",
      mat: "MAT-TMB-06",
      itemDescription: "Marine Formwork Plywood 18mm Film-Faced",
      quantity: "200.00",
      unitPrice: "50.50",
      totalAmount: "10100.00",
      status: "Approved",
      orderDate: offsetDate(4),
      expectedDate: offsetDate(-2),
      notes: "Deliver to Central Yard Covered Shed D",
    },
    {
      poNumber: "PO-2026-0104",
      sup: "SUP-101",
      proj: "PRJ-2026-01",
      mat: "MAT-CEM-01",
      itemDescription: "Portland Cement Type I/II (50kg Bags, Palletized)",
      quantity: "1500.00",
      unitPrice: "11.20",
      totalAmount: "16800.00",
      status: "Received",
      orderDate: offsetDate(15),
      expectedDate: offsetDate(10),
      notes: "Received in full - GRN-2601",
    },
    {
      poNumber: "PO-2026-0105",
      sup: "SUP-104",
      proj: "PRJ-2026-04",
      mat: "MAT-ELC-07",
      itemDescription: "Armored Copper Cable 4x25mm & Switchgear Lugs",
      quantity: "800.00",
      unitPrice: "16.50",
      totalAmount: "13200.00",
      status: "Draft",
      orderDate: offsetDate(0),
      expectedDate: offsetDate(-18),
      notes: "Preliminary quote pending finance sign-off",
    },
  ];
  for (const po of poData) {
    await db
      .insert(purchaseOrders)
      .values({
        poNumber: po.poNumber,
        supplierId: supMap.get(po.sup)!,
        projectId: projMap.get(po.proj) ?? null,
        materialId: matMap.get(po.mat) ?? null,
        itemDescription: po.itemDescription,
        quantity: po.quantity,
        unitPrice: po.unitPrice,
        totalAmount: po.totalAmount,
        status: po.status,
        orderDate: po.orderDate,
        expectedDate: po.expectedDate,
        notes: po.notes,
      })
      .onConflictDoNothing({ target: purchaseOrders.poNumber });
  }

  // 14. Equipment
  const eqData = [
    {
      assetCode: "EQP-CRN-01",
      name: "Liebherr 280 EC-H Tower Crane",
      category: "Cranes",
      model: "280 EC-H 12 Litronic",
      serialNumber: "LBH-2023-8821",
      status: "Allocated",
      proj: "PRJ-2026-01",
      operatorName: "Carlos Mendez",
      usageHours: "2840.5",
      dailyCost: "980.00",
      purchaseDate: "2023-03-10",
      lastMaintenanceDate: offsetDate(22),
      nextMaintenanceDate: offsetDate(-38),
      notes: "Annual load test certification active",
    },
    {
      assetCode: "EQP-EXC-02",
      name: "Caterpillar 336 Hydraulic Excavator",
      category: "Heavy Machinery",
      model: "CAT 336 Next Gen",
      serialNumber: "CAT-336-4410",
      status: "Allocated",
      proj: "PRJ-2026-02",
      operatorName: "Kenji Takahashi",
      usageHours: "1920.0",
      dailyCost: "640.00",
      purchaseDate: "2023-08-19",
      lastMaintenanceDate: offsetDate(15),
      nextMaintenanceDate: offsetDate(-45),
      notes: "Equipped with hydraulic rock breaker attachment",
    },
    {
      assetCode: "EQP-CNC-03",
      name: "Putzmeister 42m Concrete Boom Pump",
      category: "Concrete",
      model: "BSF 42-5.16H",
      serialNumber: "PMZ-2022-1198",
      status: "Allocated",
      proj: "PRJ-2026-01",
      operatorName: "Liam O'Connor",
      usageHours: "3110.0",
      dailyCost: "820.00",
      purchaseDate: "2022-05-04",
      lastMaintenanceDate: offsetDate(30),
      nextMaintenanceDate: offsetDate(-12),
      notes: "Pipeline wear rings inspected last month",
    },
    {
      assetCode: "EQP-LDR-04",
      name: "Komatsu WA380 Wheel Loader",
      category: "Heavy Machinery",
      model: "WA380-8",
      serialNumber: "KOM-380-7723",
      status: "Available",
      proj: null,
      operatorName: "Unassigned",
      usageHours: "1410.5",
      dailyCost: "490.00",
      purchaseDate: "2024-01-14",
      lastMaintenanceDate: offsetDate(8),
      nextMaintenanceDate: offsetDate(-60),
      notes: "Staged at Central Equipment Yard, ready for dispatch",
    },
    {
      assetCode: "EQP-TRK-05",
      name: "Volvo A30G Articulated Dump Truck",
      category: "Transport",
      model: "A30G 6x6",
      serialNumber: "VLV-30G-5520",
      status: "Maintenance",
      proj: null,
      operatorName: "Fleet Workshop",
      usageHours: "3680.0",
      dailyCost: "540.00",
      purchaseDate: "2021-11-28",
      lastMaintenanceDate: offsetDate(1),
      nextMaintenanceDate: offsetDate(-5),
      notes: "Undergoing hydraulic seal and brake caliper overhaul",
    },
    {
      assetCode: "EQP-FRK-06",
      name: "JLG 1055 Telehandler Forklift",
      category: "Transport",
      model: "1055 SkyTrak",
      serialNumber: "JLG-1055-9084",
      status: "Allocated",
      proj: "PRJ-2026-03",
      operatorName: "Tomasz Kowalski",
      usageHours: "985.0",
      dailyCost: "310.00",
      purchaseDate: "2024-06-21",
      lastMaintenanceDate: offsetDate(18),
      nextMaintenanceDate: offsetDate(-50),
      notes: "Material handling at Oakridge Logistics Hub",
    },
    {
      assetCode: "EQP-GEN-07",
      name: "Atlas Copco 250kVA Diesel Generator",
      category: "Power Tools",
      model: "QAS 250",
      serialNumber: "ATC-250-3302",
      status: "Available",
      proj: null,
      operatorName: "Unassigned",
      usageHours: "740.0",
      dailyCost: "220.00",
      purchaseDate: "2024-09-02",
      lastMaintenanceDate: offsetDate(11),
      nextMaintenanceDate: offsetDate(-70),
      notes: "Full fuel tank, load-bank tested",
    },
  ];
  for (const eq of eqData) {
    await db
      .insert(equipment)
      .values({
        assetCode: eq.assetCode,
        name: eq.name,
        category: eq.category,
        model: eq.model,
        serialNumber: eq.serialNumber,
        status: eq.status,
        projectId: eq.proj ? projMap.get(eq.proj) ?? null : null,
        operatorName: eq.operatorName,
        usageHours: eq.usageHours,
        dailyCost: eq.dailyCost,
        purchaseDate: eq.purchaseDate,
        lastMaintenanceDate: eq.lastMaintenanceDate,
        nextMaintenanceDate: eq.nextMaintenanceDate,
        notes: eq.notes,
      })
      .onConflictDoNothing({ target: equipment.assetCode });
  }
  const allEquipment = await db.select().from(equipment);
  const eqMap = new Map(allEquipment.map((e) => [e.assetCode, e.id]));

  // 15. Equipment Maintenance
  const [{ value: maintCount }] = await db
    .select({ value: count() })
    .from(equipmentMaintenance);
  if (maintCount === 0 && allEquipment.length > 0) {
    await db.insert(equipmentMaintenance).values([
      {
        equipmentId: eqMap.get("EQP-TRK-05")!,
        serviceType: "Repair",
        description: "Replace rear axle brake calipers and hoist cylinder hydraulic seals",
        cost: "3450.00",
        performedBy: "Central Fleet Workshop",
        serviceDate: offsetDate(1),
        nextDueDate: offsetDate(-90),
        status: "In Progress",
      },
      {
        equipmentId: eqMap.get("EQP-CRN-01")!,
        serviceType: "Inspection",
        description: "Monthly hoist wire rope lubrication, slew ring torque, and limit switch check",
        cost: "1280.00",
        performedBy: "Liebherr Certified Tech",
        serviceDate: offsetDate(22),
        nextDueDate: offsetDate(-38),
        status: "Completed",
      },
      {
        equipmentId: eqMap.get("EQP-EXC-02")!,
        serviceType: "Preventive",
        description: "500-hour engine oil, hydraulic filter, and undercarriage track tensioning",
        cost: "1890.00",
        performedBy: "Holt CAT Service",
        serviceDate: offsetDate(15),
        nextDueDate: offsetDate(-45),
        status: "Completed",
      },
    ]);
  }

  // 16. Expenses
  const expData = [
    {
      expenseNo: "EXP-2026-001",
      proj: "PRJ-2026-01",
      category: "Material",
      description: "Structural steel columns & curtain wall glazing batch #3",
      vendorName: "Apex Structural Steel Corp",
      amount: "1185000.00",
      paidAmount: "1050000.00",
      expenseDate: offsetDate(28),
      status: "Partial",
      receiptRef: "INV-88412",
    },
    {
      expenseNo: "EXP-2026-002",
      proj: "PRJ-2026-01",
      category: "Labor",
      description: "Core framing & MEP site crew monthly payroll allocation",
      vendorName: "BuildCore Payroll",
      amount: "920000.00",
      paidAmount: "920000.00",
      expenseDate: offsetDate(14),
      status: "Paid",
      receiptRef: "PAY-2603-A",
    },
    {
      expenseNo: "EXP-2026-003",
      proj: "PRJ-2026-01",
      category: "Equipment",
      description: "Tower crane lease, concrete pump fuel & rigging certification",
      vendorName: "Heavy Fleet Internal",
      amount: "465000.00",
      paidAmount: "465000.00",
      expenseDate: offsetDate(8),
      status: "Paid",
      receiptRef: "EQ-2603-01",
    },
    {
      expenseNo: "EXP-2026-004",
      proj: "PRJ-2026-02",
      category: "Material",
      description: "Bridge pier rebar, ready-mix high-strength concrete & aggregates",
      vendorName: "Titan Cement & Aggregates",
      amount: "840000.00",
      paidAmount: "690000.00",
      expenseDate: offsetDate(19),
      status: "Partial",
      receiptRef: "INV-77120",
    },
    {
      expenseNo: "EXP-2026-005",
      proj: "PRJ-2026-02",
      category: "Subcontractor",
      description: "Drilled shaft caisson boring & geotechnical testing",
      vendorName: "Brazos Deep Foundations LLC",
      amount: "510000.00",
      paidAmount: "510000.00",
      expenseDate: offsetDate(10),
      status: "Paid",
      receiptRef: "SUB-4402",
    },
    {
      expenseNo: "EXP-2026-006",
      proj: "PRJ-2026-03",
      category: "Material",
      description: "Tilt-wall precast panels, roofing membrane & electrical feeders",
      vendorName: "VoltLine Electrical Supply",
      amount: "980000.00",
      paidAmount: "980000.00",
      expenseDate: offsetDate(21),
      status: "Paid",
      receiptRef: "INV-55201",
    },
    {
      expenseNo: "EXP-2026-007",
      proj: "PRJ-2026-03",
      category: "Labor",
      description: "Masonry, dock installation & day labor crew wages",
      vendorName: "BuildCore Payroll",
      amount: "540000.00",
      paidAmount: "495000.00",
      expenseDate: offsetDate(4),
      status: "Partial",
      receiptRef: "PAY-2603-C",
    },
    {
      expenseNo: "EXP-2026-008",
      proj: "PRJ-2026-04",
      category: "Overhead",
      description: "Municipal building permits, BIM engineering & site fencing",
      vendorName: "City of Cedar Park",
      amount: "615000.00",
      paidAmount: "420000.00",
      expenseDate: offsetDate(6),
      status: "Approved",
      receiptRef: "PRM-9021",
    },
    {
      expenseNo: "EXP-2026-009",
      proj: "PRJ-2025-08",
      category: "Material",
      description: "Final architectural pavers, lighting & landscaping closeout",
      vendorName: "ClearView Architectural Glass",
      amount: "1520000.00",
      paidAmount: "1520000.00",
      expenseDate: offsetDate(60),
      status: "Paid",
      receiptRef: "CLOSE-2508",
    },
    {
      expenseNo: "EXP-2026-010",
      proj: "PRJ-2025-11",
      category: "Equipment",
      description: "Site excavation & concrete pad formwork mobilization",
      vendorName: "LoneStar Lumber & Formwork",
      amount: "390000.00",
      paidAmount: "310000.00",
      expenseDate: offsetDate(35),
      status: "Partial",
      receiptRef: "INV-33091",
    },
  ];
  for (const ex of expData) {
    await db
      .insert(expenses)
      .values({
        expenseNo: ex.expenseNo,
        projectId: projMap.get(ex.proj) ?? null,
        category: ex.category,
        description: ex.description,
        vendorName: ex.vendorName,
        amount: ex.amount,
        paidAmount: ex.paidAmount,
        expenseDate: ex.expenseDate,
        status: ex.status,
        receiptRef: ex.receiptRef,
      })
      .onConflictDoNothing({ target: expenses.expenseNo });
  }
  const allExpenses = await db.select().from(expenses);
  const expMap = new Map(allExpenses.map((e) => [e.expenseNo, e.id]));

  // 17. Payments
  const payData = [
    {
      paymentNo: "PMT-2026-001",
      proj: "PRJ-2026-01",
      exp: null,
      direction: "Incoming",
      partyName: "Meridian Real Estate Partners",
      amount: "1450000.00",
      paymentMethod: "Bank Transfer",
      referenceNo: "WIRE-994021",
      paymentDate: offsetDate(12),
      status: "Completed",
      notes: "Progress Billing Draw #6",
    },
    {
      paymentNo: "PMT-2026-002",
      proj: "PRJ-2026-01",
      exp: "EXP-2026-001",
      direction: "Outgoing",
      partyName: "Apex Structural Steel Corp",
      amount: "450000.00",
      paymentMethod: "Bank Transfer",
      referenceNo: "ACH-88210",
      paymentDate: offsetDate(9),
      status: "Completed",
      notes: "Partial settlement for INV-88412",
    },
    {
      paymentNo: "PMT-2026-003",
      proj: "PRJ-2026-02",
      exp: null,
      direction: "Incoming",
      partyName: "Central Texas Transit Authority",
      amount: "980000.00",
      paymentMethod: "Bank Transfer",
      referenceNo: "GOV-51029",
      paymentDate: offsetDate(7),
      status: "Completed",
      notes: "Milestone #3 bridge pier certification",
    },
    {
      paymentNo: "PMT-2026-004",
      proj: "PRJ-2026-02",
      exp: "EXP-2026-004",
      direction: "Outgoing",
      partyName: "Titan Cement & Aggregates",
      amount: "290000.00",
      paymentMethod: "Check",
      referenceNo: "CHK-40218",
      paymentDate: offsetDate(3),
      status: "Completed",
      notes: "Concrete delivery statement payment",
    },
    {
      paymentNo: "PMT-2026-005",
      proj: "PRJ-2026-03",
      exp: null,
      direction: "Incoming",
      partyName: "Apex Freight & Supply Co.",
      amount: "720000.00",
      paymentMethod: "Bank Transfer",
      referenceNo: "WIRE-77190",
      paymentDate: offsetDate(1),
      status: "Pending",
      notes: "Progress Billing Draw #5 (in clearing)",
    },
  ];
  for (const p of payData) {
    await db
      .insert(payments)
      .values({
        paymentNo: p.paymentNo,
        projectId: projMap.get(p.proj) ?? null,
        expenseId: p.exp ? expMap.get(p.exp) ?? null : null,
        direction: p.direction,
        partyName: p.partyName,
        amount: p.amount,
        paymentMethod: p.paymentMethod,
        referenceNo: p.referenceNo,
        paymentDate: p.paymentDate,
        status: p.status,
        notes: p.notes,
      })
      .onConflictDoNothing({ target: payments.paymentNo });
  }

  // 18. Payroll Records for current month
  const [{ value: payrollCount }] = await db
    .select({ value: count() })
    .from(payrollRecords);
  if (payrollCount === 0 && allEmployees.length > 0) {
    const month = currentMonth();
    const rows = allEmployees.map((emp, idx) => {
      const isDay = emp.employmentType === "Day Labor";
      const daysPresent = emp.status === "On Leave" ? 12 : 20 + (idx % 3);
      const daysLate = idx % 4 === 0 ? 1 : 0;
      const otHours = emp.status === "On Leave" ? 0 : 4 + (idx % 5) * 2;
      const dailyRate = Number(emp.dailyRate || 0);
      const monthly = Number(emp.monthlySalary || 0);
      const basePay = isDay ? dailyRate * daysPresent : monthly;
      const hourly = isDay ? dailyRate / 8 : monthly / 176;
      const overtimePay = Number((hourly * 1.5 * otHours).toFixed(2));
      const deductions = Number((basePay * 0.08).toFixed(2));
      const netPay = Number((basePay + overtimePay - deductions).toFixed(2));
      return {
        employeeId: emp.id,
        periodMonth: month,
        daysPresent,
        daysLate,
        overtimeHours: otHours.toFixed(2),
        basePay: basePay.toFixed(2),
        overtimePay: overtimePay.toFixed(2),
        deductions: deductions.toFixed(2),
        netPay: netPay.toFixed(2),
        status: idx < 6 ? "Paid" : idx < 10 ? "Approved" : "Draft",
        paidDate: idx < 6 ? offsetDate(2) : null,
      };
    });
    await db
      .insert(payrollRecords)
      .values(rows)
      .onConflictDoNothing({
        target: [payrollRecords.employeeId, payrollRecords.periodMonth],
      });
  }

  // 19. Saved Project Reports
  const repData: Array<typeof projectReports.$inferInsert> = [
    {
      reportCode: "RPT-2026-01",
      title: "Executive Portfolio Progress Summary",
      reportType: "Project",
      projectId: null,
      periodLabel: currentMonth(),
      summary:
        "Across 6 total projects, 3 are actively advancing, 1 is completed on budget, 1 is in planning, and 1 is on permit hold.",
      metricsJson: { totalProjects: 6, active: 3, completed: 1, avgProgress: 59 },
      generatedBy: "Marcus Vance",
    },
    {
      reportCode: "RPT-2026-02",
      title: "Monthly Warehouse & Low-Stock Audit",
      reportType: "Inventory",
      projectId: null,
      periodLabel: currentMonth(),
      summary:
        "12 active SKUs audited; 3 critical items (Rebar #5, Formwork Plywood, Curtain Wall Glass) require immediate replenishment.",
      metricsJson: { totalSkus: 12, lowStockItems: 3 },
      generatedBy: "Sarah Al-Mansoor",
    },
    {
      reportCode: "RPT-2026-03",
      title: "Skyline Meridian Tower Cost & Budget Ledger",
      reportType: "Financial",
      projectId: projMap.get("PRJ-2026-01") ?? null,
      periodLabel: currentMonth(),
      summary:
        "Cumulative expenditure is ETB 2.57M against an ETB 4.85M approved budget (53.0% utilized vs 72% physical completion).",
      metricsJson: { budget: 4850000, spent: 2570000, progressPct: 72 },
      generatedBy: "Robert Okafor",
    },
    {
      reportCode: "RPT-2026-04",
      title: "Workforce & Day-Labor Attendance Report",
      reportType: "Attendance",
      projectId: null,
      periodLabel: currentMonth(),
      summary:
        "Consolidated daily check-in, late arrival, and overtime record across permanent, contract, and day-labor staff.",
      metricsJson: { totalWorkers: 14, dayLaborers: 4 },
      generatedBy: "David Chen",
    },
  ];
  for (const r of repData) {
    await db
      .insert(projectReports)
      .values(r)
      .onConflictDoNothing({ target: projectReports.reportCode });
  }

  // 20. Notifications
  const [{ value: notifCount }] = await db
    .select({ value: count() })
    .from(notifications);
  if (notifCount === 0) {
    await db.insert(notifications).values([
      {
        title: "Low Stock Alert: Deformed Steel Rebar #5",
        message: "Current balance is 18.5 Tons (minimum threshold: 30 Tons).",
        type: "alert",
        module: "inventory",
        link: "/inventory",
        isRead: false,
      },
      {
        title: "Low Stock Alert: Marine Formwork Plywood",
        message: "Only 85 Sheets remaining in Covered Shed D (min: 150 Sheets).",
        type: "warning",
        module: "inventory",
        link: "/inventory",
        isRead: false,
      },
      {
        title: "Urgent Material Request MR-2026-001",
        message: "Mateo Silva requested 35 Tons of Rebar #5 for Colorado River Overpass.",
        type: "warning",
        module: "inventory",
        link: "/inventory",
        isRead: false,
      },
      {
        title: "Equipment In Maintenance: Volvo A30G",
        message: "EQP-TRK-05 moved to Fleet Workshop for hydraulic seal repair.",
        type: "info",
        module: "equipment",
        link: "/equipment",
        isRead: false,
      },
      {
        title: "Client Payment Received",
        message: "ETB 980,000 received from Central Texas Transit Authority (PMT-2026-003).",
        type: "success",
        module: "finance",
        link: "/finance",
        isRead: true,
      },
    ]);
  }

  console.log("Database seed completed successfully.");
}

if (require.main === module) {
  seedDatabase()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Seed error:", err);
      await pool.end();
      process.exit(1);
    });
}
