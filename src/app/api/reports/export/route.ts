import { NextRequest, NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { db } from "@/db";
import {
  attendance,
  companySettings,
  departments,
  employees,
  expenses,
  materials,
  projects,
} from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import {
  currentYearMonth,
  formatCurrency,
  resolveCurrencySymbol,
  todayIsoDate,
} from "@/lib/format";
import { handleApiError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: NextRequest) {
  const auth = await requirePermission("reports", "read");
  if (auth.error) return auth.error;

  try {
    const type = (req.nextUrl.searchParams.get("type") || "projects").toLowerCase();
    const format = (req.nextUrl.searchParams.get("format") || "pdf").toLowerCase();
    const monthParam = req.nextUrl.searchParams.get("month");
    const month =
      monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentYearMonth();

    const [settings] = await db.select().from(companySettings).limit(1);
    const companyName = settings?.companyName ?? "BuildCore Construction Group";
    const sym = resolveCurrencySymbol(settings?.currencySymbol);

    let title = "Project Status Report";
    let headers: string[] = [];
    let rows: Array<Array<string | number>> = [];

    if (type === "inventory") {
      title = "Inventory & Material Stock Balance Report";
      headers = [
        "SKU",
        "Material Name",
        "Category",
        "Unit",
        "Current Stock",
        "Min Level",
        "Unit Cost",
        "Total Value",
        "Status",
      ];
      const mats = await db.select().from(materials).orderBy(materials.sku);
      rows = mats.map((m) => {
        const cur = Number(m.currentStock);
        const min = Number(m.minStockLevel);
        const cost = Number(m.unitCost);
        const status = cur === 0 ? "Out of Stock" : cur <= min ? "Low Stock" : "In Stock";
        return [
          m.sku,
          m.name,
          m.category,
          m.unit,
          cur,
          min,
          formatCurrency(cost, sym),
          formatCurrency(cur * cost, sym),
          status,
        ];
      });
    } else if (type === "attendance") {
      title = `Monthly Workforce Attendance Report (${month})`;
      headers = [
        "Worker ID",
        "Full Name",
        "Department",
        "Type",
        "Present",
        "Late",
        "Absent",
        "Overtime (Hrs)",
      ];
      const [emps, att] = await Promise.all([
        db
          .select({
            id: employees.id,
            workerId: employees.workerId,
            fullName: employees.fullName,
            dept: departments.name,
            type: employees.employmentType,
          })
          .from(employees)
          .leftJoin(departments, eq(employees.departmentId, departments.id))
          .orderBy(employees.workerId),
        db
          .select()
          .from(attendance)
          .where(sql`to_char(${attendance.date}, 'YYYY-MM') = ${month}`),
      ]);
      rows = emps.map((e) => {
        const list = att.filter((a) => a.employeeId === e.id);
        const present = list.filter((a) => a.status === "Present").length;
        const late = list.filter((a) => a.status === "Late").length;
        const absent = list.filter((a) => a.status === "Absent").length;
        const ot = list.reduce((s, a) => s + Number(a.overtimeHours || 0), 0);
        return [
          e.workerId,
          e.fullName,
          e.dept ?? "General",
          e.type,
          present,
          late,
          absent,
          Number(ot.toFixed(1)),
        ];
      });
    } else if (type === "financial") {
      title = "Financial & Project Expense Ledger Report";
      headers = [
        "Expense No",
        "Date",
        "Project",
        "Category",
        "Vendor",
        "Description",
        "Amount",
        "Paid",
        "Balance",
        "Status",
      ];
      const exps = await db
        .select({
          expenseNo: expenses.expenseNo,
          expenseDate: expenses.expenseDate,
          projectName: projects.name,
          category: expenses.category,
          vendorName: expenses.vendorName,
          description: expenses.description,
          amount: expenses.amount,
          paidAmount: expenses.paidAmount,
          status: expenses.status,
        })
        .from(expenses)
        .leftJoin(projects, eq(expenses.projectId, projects.id))
        .orderBy(desc(expenses.expenseDate));
      rows = exps.map((e) => {
        const amt = Number(e.amount);
        const paid = Number(e.paidAmount);
        return [
          e.expenseNo,
          e.expenseDate,
          e.projectName ?? "General",
          e.category,
          e.vendorName ?? "—",
          e.description,
          formatCurrency(amt, sym),
          formatCurrency(paid, sym),
          formatCurrency(Math.max(0, amt - paid), sym),
          e.status,
        ];
      });
    } else if (type === "workers") {
      title = "Employee & Worker Directory Report";
      headers = [
        "Worker ID",
        "Full Name",
        "Department",
        "Position",
        "Assigned Project",
        "Type",
        "Status",
        "Monthly Salary",
        "Daily Rate",
        "Phone",
      ];
      const emps = await db
        .select({
          workerId: employees.workerId,
          fullName: employees.fullName,
          dept: departments.name,
          jobPosition: employees.jobPosition,
          projectName: projects.name,
          employmentType: employees.employmentType,
          status: employees.status,
          monthlySalary: employees.monthlySalary,
          dailyRate: employees.dailyRate,
          phone: employees.phone,
        })
        .from(employees)
        .leftJoin(departments, eq(employees.departmentId, departments.id))
        .leftJoin(projects, eq(employees.projectId, projects.id))
        .orderBy(employees.workerId);
      rows = emps.map((e) => [
        e.workerId,
        e.fullName,
        e.dept ?? "General",
        e.jobPosition,
        e.projectName ?? "Unassigned",
        e.employmentType,
        e.status,
        formatCurrency(e.monthlySalary, sym),
        formatCurrency(e.dailyRate, sym),
        e.phone,
      ]);
    } else {
      title = "Construction Projects Progress & Budget Report";
      headers = [
        "Code",
        "Project Name",
        "Location",
        "Manager",
        "Start Date",
        "Target Date",
        "Status",
        "Progress",
        "Budget",
        "Spent",
      ];
      const [projs, exps] = await Promise.all([
        db.select().from(projects).orderBy(projects.code),
        db.select().from(expenses),
      ]);
      rows = projs.map((p) => {
        const spent = exps
          .filter((e) => e.projectId === p.id)
          .reduce((s, e) => s + Number(e.amount || 0), 0);
        return [
          p.code,
          p.name,
          p.location,
          p.managerName,
          p.startDate,
          p.completionDate,
          p.status,
          `${p.progress}%`,
          formatCurrency(p.budget, sym),
          formatCurrency(spent, sym),
        ];
      });
    }

    const fileBase = `buildcore-${type}-report-${todayIsoDate()}`;

    if (format === "csv") {
      const csvLines = [
        headers.map(escapeCsvCell).join(","),
        ...rows.map((r) => r.map(escapeCsvCell).join(",")),
      ];
      return new NextResponse(csvLines.join("\r\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${fileBase}.csv"`,
        },
      });
    }

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = companyName;
      workbook.created = new Date();
      const sheet = workbook.addWorksheet(type.toUpperCase());

      sheet.mergeCells(1, 1, 1, headers.length);
      const titleCell = sheet.getCell(1, 1);
      titleCell.value = `${companyName} — ${title}`;
      titleCell.font = { size: 14, bold: true, color: { argb: "FFFFFFFF" } };
      titleCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0F172A" },
      };
      titleCell.alignment = { vertical: "middle", horizontal: "left" };
      sheet.getRow(1).height = 30;

      sheet.mergeCells(2, 1, 2, headers.length);
      const metaCell = sheet.getCell(2, 1);
      metaCell.value = `Generated on ${todayIsoDate()} by ${auth.user.name} (${auth.user.roleName})`;
      metaCell.font = { size: 10, italic: true, color: { argb: "FF475569" } };
      sheet.getRow(2).height = 20;

      const headerRow = sheet.addRow(headers);
      headerRow.height = 24;
      headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFD97706" },
        };
        cell.alignment = { vertical: "middle", horizontal: "left" };
      });

      rows.forEach((r, idx) => {
        const row = sheet.addRow(r);
        if (idx % 2 === 1) {
          row.eachCell((cell) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFF8FAFC" },
            };
          });
        }
      });

      headers.forEach((h, idx) => {
        const maxLen = Math.max(
          h.length,
          ...rows.map((r) => String(r[idx] ?? "").length)
        );
        sheet.getColumn(idx + 1).width = Math.min(42, Math.max(12, maxLen + 3));
      });

      const buffer = await workbook.xlsx.writeBuffer();
      return new NextResponse(Buffer.from(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${fileBase}.xlsx"`,
        },
      });
    }

    // Default: PDF Export via jsPDF + autoTable
    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 842, 68, "F");

    doc.setTextColor(245, 158, 11);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(companyName.toUpperCase(), 36, 26);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text(title, 36, 48);

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(203, 213, 225);
    doc.text(
      `Generated: ${todayIsoDate()} | By: ${auth.user.name} (${auth.user.roleName}) | Records: ${rows.length}`,
      806,
      48,
      { align: "right" }
    );

    autoTable(doc, {
      startY: 84,
      head: [headers],
      body: rows.map((r) => r.map((c) => String(c))),
      styles: { fontSize: 8, cellPadding: 5, textColor: [30, 41, 59] },
      headStyles: {
        fillColor: [217, 119, 6],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 32, right: 32 },
    });

    const pdfArrayBuffer = doc.output("arraybuffer");
    return new NextResponse(Buffer.from(pdfArrayBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileBase}.pdf"`,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to export report");
  }
}
