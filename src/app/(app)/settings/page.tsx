"use client";
import { tr } from "@/lib/i18n";

import React, { useEffect, useState } from "react";
import { Save, Database, Server, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/AppShell";
import { useI18n } from "@/components/I18nProvider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import {
  DEFAULT_CURRENCY,
  DEFAULT_CURRENCY_SYMBOL,
  resolveCurrencySymbol,
} from "@/lib/format";
import {
  AccessDenied,
  LoadingSkeleton,
  PageHeader,
  ToastBanner,
  btnPrimary,
  inputCls,
  labelCls,
} from "@/components/ui";

export default function SettingsPage() {
  const router = useRouter();
  const { can } = useSession();
  const { t } = useI18n();
  const canRead = can("settings", "read");
  const canWrite = can("settings", "write");

  const [tab, setTab] = useState<"company" | "deployment">("company");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [form, setForm] = useState({
    companyName: "BuildCore Construction Group",
    tagline: "",
    registrationNo: "",
    address: "",
    phone: "",
    email: "operations@buildcore.io",
    website: "",
    currency: DEFAULT_CURRENCY,
    currencySymbol: DEFAULT_CURRENCY_SYMBOL,
    fiscalYearStart: "January",
    standardWorkHours: 8,
    overtimeMultiplier: "1.50",
    lowStockAlertsEnabled: true,
  });

  useEffect(() => {
    if (!canRead) {
      queueMicrotask(() => setLoading(false));
      return;
    }
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          setForm({
            companyName: d.settings.companyName ?? "",
            tagline: d.settings.tagline ?? "",
            registrationNo: d.settings.registrationNo ?? "",
            address: d.settings.address ?? "",
            phone: d.settings.phone ?? "",
            email: d.settings.email ?? "",
            website: d.settings.website ?? "",
            currency:
              d.settings.currency === "USD" || !d.settings.currency
                ? DEFAULT_CURRENCY
                : d.settings.currency,
            currencySymbol: resolveCurrencySymbol(d.settings.currencySymbol),
            fiscalYearStart: d.settings.fiscalYearStart ?? "January",
            standardWorkHours: Number(d.settings.standardWorkHours ?? 8),
            overtimeMultiplier: String(d.settings.overtimeMultiplier ?? "1.50"),
            lowStockAlertsEnabled: Boolean(d.settings.lowStockAlertsEnabled),
          });
        }
      })
      .finally(() => setLoading(false));
  }, [canRead]);

  if (!canRead) return <AccessDenied moduleName="System Settings" />;
  if (loading) return <LoadingSkeleton />;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          standardWorkHours: Number(form.standardWorkHours),
          overtimeMultiplier: Number(form.overtimeMultiplier),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setToast({ type: "success", message: "System settings saved." });
      router.refresh();
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("System Settings")}
        subtitle={tr("Configure company details, payroll rules, currency formatting, and cloud deployment specifications.")}
      />

      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setTab("company")}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer ${
            tab === "company"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          
          {tr("Company & Payroll Rules")}
        </button>
        <button
          type="button"
          onClick={() => setTab("deployment")}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer ${
            tab === "deployment"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          
          {tr("Neon PostgreSQL Deployment Guide")}
        </button>
      </div>

      {tab === "company" ? (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-6"
        >
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <label className={labelCls}>{t("settings.language")}</label>
            <div className="flex flex-wrap items-center gap-3">
              <LanguageSwitcher showIcon={false} />
              <p className="text-xs text-slate-500">{t("settings.languageHint")}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelCls}>{tr("Company Name *")}</label>
              <input
                required
                disabled={!canWrite}
                className={inputCls}
                value={form.companyName}
                onChange={(e) =>
                  setForm({ ...form, companyName: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Contractor Registration / License #")}</label>
              <input
                disabled={!canWrite}
                className={inputCls}
                value={form.registrationNo}
                onChange={(e) =>
                  setForm({ ...form, registrationNo: e.target.value })
                }
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>{tr("Company Tagline")}</label>
              <input
                disabled={!canWrite}
                className={inputCls}
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Official Email *")}</label>
              <input
                type="email"
                required
                disabled={!canWrite}
                className={inputCls}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Headquarters Phone")}</label>
              <input
                disabled={!canWrite}
                className={inputCls}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>{tr("Headquarters Address")}</label>
              <input
                disabled={!canWrite}
                className={inputCls}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Currency Code")}</label>
              <select
                disabled={!canWrite}
                className={inputCls}
                value={form.currency}
                onChange={(e) => {
                  const map: Record<string, string> = {
                    EUR: "€",
                    GBP: "£",
                    AED: "AED ",
                    ETB: DEFAULT_CURRENCY_SYMBOL,
                    SAR: "SAR ",
                  };
                  setForm({
                    ...form,
                    currency: e.target.value,
                    currencySymbol: map[e.target.value] ?? DEFAULT_CURRENCY_SYMBOL,
                  });
                }}
              >
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="AED">AED</option>
                <option value="SAR">SAR</option>
                <option value="ETB">ETB (Birr)</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr("Currency Symbol")}</label>
              <input
                disabled={!canWrite}
                className={inputCls}
                value={form.currencySymbol}
                onChange={(e) =>
                  setForm({ ...form, currencySymbol: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Standard Work Hours / Day")}</label>
              <input
                type="number"
                min={4}
                max={16}
                disabled={!canWrite}
                className={inputCls}
                value={form.standardWorkHours}
                onChange={(e) =>
                  setForm({
                    ...form,
                    standardWorkHours: Number(e.target.value),
                  })
                }
              />
            </div>
            <div>
              <label className={labelCls}>{tr("Overtime Pay Multiplier")}</label>
              <input
                type="number"
                step="0.05"
                min={1}
                max={4}
                disabled={!canWrite}
                className={inputCls}
                value={form.overtimeMultiplier}
                onChange={(e) =>
                  setForm({ ...form, overtimeMultiplier: e.target.value })
                }
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              disabled={!canWrite}
              checked={form.lowStockAlertsEnabled}
              onChange={(e) =>
                setForm({ ...form, lowStockAlertsEnabled: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 accent-amber-600"
            />
            
            {tr("Automatically trigger notifications when material stock falls below minimum threshold")}
          </label>

          {canWrite && (
            <div className="flex justify-end border-t border-slate-200 pt-4">
              <button type="submit" disabled={saving} className={btnPrimary}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save System Settings"}
              </button>
            </div>
          )}
        </form>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200">
              <Database className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              
              {tr("1. Provision Neon PostgreSQL")}
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              
              {tr("Create a project on")} <strong>neon.tech</strong>  {tr("and copy the pooled PostgreSQL connection string (ending in")}{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">
                ?sslmode=require
              </code>
              
              {tr("). This app automatically enables SSL in")}{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">
                src/db/index.ts
              </code>{" "}
              
              {tr("whenever a Neon URL is detected.")}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-200">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              
              {tr("2. Configure Environment")}
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              
              {tr("Set")} <code className="rounded bg-slate-100 px-1">DATABASE_URL</code>,{" "}
              
              {tr("a strong 32+ char")}{" "}
              <code className="rounded bg-slate-100 px-1">SESSION_SECRET</code>{tr(", and")} <code className="rounded bg-slate-100 px-1">COOKIE_SECURE=true</code>{" "}
              
              {tr("for HTTPS. Push tables with")}{" "}
              <code className="rounded bg-slate-100 px-1">
                npx drizzle-kit push --force
              </code>{" "}
              
              {tr("and seed initial roles via")}{" "}
              <code className="rounded bg-slate-100 px-1">
                npx tsx src/db/seed.ts
              </code>
              .
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-50 text-sky-600 border border-sky-200">
              <Server className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              
              {tr("3. Deploy to Cloud / VPS")}
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              
              {tr("Deploy directly to")} <strong>Vercel</strong>, <strong>{tr("Railway")}</strong>{tr(", or a Linux VPS with PM2 + Nginx. Build with")}{" "}
              <code className="rounded bg-slate-100 px-1">npm run build</code>  {tr("and start with")}{" "}
              <code className="rounded bg-slate-100 px-1">npm run start</code>{tr(". Verify uptime at")}{" "}
              <code className="rounded bg-slate-100 px-1">/api/health</code>.
            </p>
          </div>
        </div>
      )}

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
