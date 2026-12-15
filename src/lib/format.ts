export const DEFAULT_CURRENCY = "ETB";
export const DEFAULT_CURRENCY_SYMBOL = "ETB ";

export function resolveCurrencySymbol(
  symbol: string | null | undefined
): string {
  const trimmed = symbol?.trim();
  return !trimmed || trimmed === "$" || trimmed === "Br"
    ? DEFAULT_CURRENCY_SYMBOL
    : symbol!;
}

export function formatCurrency(
  value: number | string | null | undefined,
  symbol = DEFAULT_CURRENCY_SYMBOL
): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return `${symbol}0.00`;
  return `${symbol}${num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatCompactCurrency(
  value: number | string | null | undefined,
  symbol = DEFAULT_CURRENCY_SYMBOL
): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return `${symbol}0`;
  if (Math.abs(num) >= 1_000_000) {
    return `${symbol}${(num / 1_000_000).toFixed(2)}M`;
  }
  if (Math.abs(num) >= 1_000) {
    return `${symbol}${(num / 1_000).toFixed(1)}K`;
  }
  return `${symbol}${num.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export function formatNumber(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "0";
  return num.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  });
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function currentYearMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const str =
    typeof value === "string" ? value.slice(0, 10) : value.toISOString().slice(0, 10);
  const [y, m, d] = str.split("-").map(Number);
  if (!y || !m || !d) return str;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function getInitials(name: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "BC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getStatusBadgeClass(status: string): string {
  const s = (status || "").toLowerCase();
  if (
    [
      "active",
      "completed",
      "present",
      "approved",
      "fulfilled",
      "received",
      "paid",
      "available",
      "in stock",
      "incoming",
      "success",
    ].includes(s)
  ) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (
    [
      "in progress",
      "planning",
      "submitted",
      "allocated",
      "review",
      "scheduled",
      "normal",
      "permanent",
      "stock_in",
      "info",
    ].includes(s)
  ) {
    return "bg-sky-50 text-sky-700 border-sky-200";
  }
  if (
    [
      "pending",
      "on hold",
      "late",
      "half day",
      "maintenance",
      "low stock",
      "partial",
      "draft",
      "on leave",
      "medium",
      "contract",
      "day labor",
      "warning",
    ].includes(s)
  ) {
    return "bg-amber-50 text-amber-800 border-amber-200";
  }
  if (
    [
      "absent",
      "cancelled",
      "rejected",
      "terminated",
      "retired",
      "out of stock",
      "failed",
      "critical",
      "urgent",
      "high",
      "stock_out",
      "outgoing",
      "alert",
    ].includes(s)
  ) {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  return "bg-slate-100 text-slate-700 border-slate-200";
}

export function parsePositiveInt(val: string | number | null | undefined): number | null {
  const n = Number(val);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}
