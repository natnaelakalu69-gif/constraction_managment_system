"use client";
import { tr } from "@/lib/i18n";

import React, { useState } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useRouter } from "next/navigation";
import {
  HardHat,
  Lock,
  Mail,
  User,
  ArrowRight,
  ShieldCheck,
  Building2,
  BarChart3,
  AlertCircle,
} from "lucide-react";

const DEMO_ACCOUNTS = [
  { role: "Super Admin", username: "admin" },
  { role: "Project Manager", username: "pm" },
  { role: "HR Manager", username: "hr" },
  { role: "Store Manager", username: "store" },
  { role: "Finance Manager", username: "finance" },
  { role: "Procurement Officer", username: "procurement" },
  { role: "Site Engineer", username: "engineer" },
  { role: "Viewer", username: "viewer" },
];

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("Admin@1234");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { username, password }
          : { name, username, email, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Authentication failed");
        setLoading(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  async function quickSignIn(demoUsername: string) {
    setMode("login");
    setUsername(demoUsername);
    setPassword("Admin@1234");
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: demoUsername, password: "Admin@1234" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to sign in");
        setLoading(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-white lg:grid-cols-12">
      {/* Left Showcase Panel */}
      <div className="relative hidden lg:col-span-7 lg:flex lg:flex-col lg:justify-between overflow-hidden bg-slate-950 p-12 text-white">
        <img
          src="/images/hero-construction.svg"
          alt={tr("Commercial construction site at golden hour")}
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/55 to-slate-950/40" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-lg">
            <HardHat className="h-6 w-6 stroke-[2.2]" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">BuildCore CMS</p>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-400">
              
              {tr("Construction Management System")}
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-6">
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-white">
            
            {tr("Every site, crew, material, and dollar in one centralized platform.")}
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            
            {tr("Enterprise construction operations powered by PostgreSQL, role-based access control, live stock tracking, daily labor attendance, payroll, and instant PDF & Excel reporting.")}
          </p>

          <div className="grid grid-cols-3 gap-4 pt-2">
            <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <Building2 className="h-5 w-5 text-amber-400" />
              <p className="mt-2 text-sm font-semibold text-white">{tr("11 Modules")}</p>
              <p className="text-xs text-slate-300">{tr("End-to-end site control")}</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <ShieldCheck className="h-5 w-5 text-amber-400" />
              <p className="mt-2 text-sm font-semibold text-white">{tr("8 RBAC Roles")}</p>
              <p className="text-xs text-slate-300">{tr("Department permissions")}</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <BarChart3 className="h-5 w-5 text-amber-400" />
              <p className="mt-2 text-sm font-semibold text-white">{tr("PDF & Excel")}</p>
              <p className="text-xs text-slate-300">{tr("Instant audit exports")}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Auth Panel */}
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:col-span-5">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-4 flex justify-end">
            <LanguageSwitcher />
          </div>
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
              <HardHat className="h-5 w-5 stroke-[2.2]" />
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">BuildCore CMS</p>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-amber-600">
                
                {tr("Construction Management")}
              </p>
            </div>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {mode === "login" ? "Sign in to workspace" : "Create viewer account"}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            {mode === "login"
              ? "Access your construction projects, inventory, HR, and finance modules."
              : "Register a new account. Administrators can upgrade your role later."}
          </p>

          {error && (
            <div className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{tr(error)}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                  
                  {tr("Full Name")}
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Ellis"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                
                {tr("Username")}
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>
            </div>

            {mode === "register" && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                  
                  {tr("Work Email")}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                
                {tr("Password")}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-amber-600 disabled:opacity-60 transition cursor-pointer"
            >
              {loading
                ? "Authenticating..."
                : mode === "login"
                ? "Sign In"
                : "Create Account"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-4 text-center text-xs text-slate-500">
            {mode === "login" ? (
              <>
                
                {tr("Need a viewer account?")}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError("");
                    setEmail("");
                    setUsername("");
                    setPassword("");
                  }}
                  className="font-semibold text-amber-700 hover:underline cursor-pointer"
                >
                  
                  {tr("Register here")}
                </button>
              </>
            ) : (
              <>
                
                {tr("Already registered?")}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError("");
                    setUsername("admin");
                    setEmail("");
                    setPassword("Admin@1234");
                  }}
                  className="font-semibold text-amber-700 hover:underline cursor-pointer"
                >
                  
                  {tr("Sign in")}
                </button>
              </>
            )}
          </div>

          {/* One-click RBAC Demo Role Selector */}
          <div className="mt-8 border-t border-slate-200 pt-6">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              
              {tr("Quick Role Preview (Password: Admin@1234)")}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.username}
                  type="button"
                  disabled={loading}
                  onClick={() => quickSignIn(acct.username)}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:border-amber-400 hover:bg-amber-50 hover:text-slate-900 transition cursor-pointer"
                >
                  <span className="truncate">{acct.role}</span>
                  <ArrowRight className="h-3 w-3 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
