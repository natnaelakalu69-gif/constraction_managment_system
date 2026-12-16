"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Package,
  Truck,
  Users,
  CalendarCheck2,
  Wallet,
  Wrench,
  BarChart3,
  ShieldCheck,
  Settings,
  Bell,
  LogOut,
  Menu,
  X,
  CheckCheck,
  HardHat,
  FileSpreadsheet,
} from "lucide-react";
import type { RolePermissions } from "@/db/schema";
import {
  hasPermission,
  type AppModuleKey,
  type PermissionAction,
} from "@/lib/rbac";
import { getInitials, resolveCurrencySymbol } from "@/lib/format";
import { tr } from "@/lib/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export interface ShellUser {
  id: number;
  name: string;
  username: string;
  email: string;
  phone: string;
  jobTitle: string;
  roleId: number;
  roleName: string;
  permissions: RolePermissions;
}

export interface ShellSettings {
  companyName: string;
  currency: string;
  currencySymbol: string;
}

interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

interface SessionContextValue {
  user: ShellUser;
  settings: ShellSettings;
  currencySymbol: string;
  can: (moduleKey: AppModuleKey, action?: PermissionAction) => boolean;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used inside AppShell");
  }
  return ctx;
}

const NAV_GROUPS: Array<{
  heading: string;
  items: Array<{
    label: string;
    href: string;
    moduleKey: AppModuleKey;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}> = [
  {
    heading: "Core",
    items: [
      {
        label: "Dashboard",
        href: "/",
        moduleKey: "dashboard",
        icon: LayoutDashboard,
      },
      {
        label: "Projects",
        href: "/projects",
        moduleKey: "projects",
        icon: Building2,
      },
    ],
  },
  {
    heading: "Site & Materials",
    items: [
      {
        label: "Inventory & Materials",
        href: "/inventory",
        moduleKey: "inventory",
        icon: Package,
      },
      {
        label: "Procurement & Suppliers",
        href: "/procurement",
        moduleKey: "procurement",
        icon: Truck,
      },
      {
        label: "Equipment",
        href: "/equipment",
        moduleKey: "equipment",
        icon: Wrench,
      },
    ],
  },
  {
    heading: "Workforce",
    items: [
      {
        label: "Employees & Workers",
        href: "/employees",
        moduleKey: "employees",
        icon: Users,
      },
      {
        label: "Attendance",
        href: "/attendance",
        moduleKey: "attendance",
        icon: CalendarCheck2,
      },
    ],
  },
  {
    heading: "Finance & Insights",
    items: [
      {
        label: "Finance & Expenses",
        href: "/finance",
        moduleKey: "finance",
        icon: Wallet,
      },
      {
        label: "Reports & Analytics",
        href: "/reports",
        moduleKey: "reports",
        icon: BarChart3,
      },
    ],
  },
  {
    heading: "Administration",
    items: [
      {
        label: "Users & Permissions",
        href: "/users",
        moduleKey: "users",
        icon: ShieldCheck,
      },
      {
        label: "System Settings",
        href: "/settings",
        moduleKey: "settings",
        icon: Settings,
      },
    ],
  },
];

export function AppShell({
  user,
  settings,
  initialUnreadCount,
  children,
}: {
  user: ShellUser;
  settings: ShellSettings;
  initialUnreadCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loggingOut, setLoggingOut] = useState(false);

  const can = (moduleKey: AppModuleKey, action: PermissionAction = "read") => {
    if (user.roleName === "Super Admin") return true;
    return hasPermission(user.permissions, moduleKey, action);
  };

  useEffect(() => {
    queueMicrotask(() => setSidebarOpen(false));
  }, [pathname]);

  async function openNotifications() {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications ?? []);
        setUnreadCount(
          (data.notifications ?? []).filter((n: NotificationItem) => !n.isRead).length
        );
      }
    }
  }

  async function markAllRead() {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (res.ok) {
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    }
  }

  async function markOneRead(n: NotificationItem) {
    if (!n.isRead) {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: n.id }),
      });
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setNotifOpen(false);
    if (n.link) router.push(n.link);
  }

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const activeNavItem = NAV_GROUPS.flatMap((g) => g.items).find((item) =>
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
  );

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800 px-5">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-slate-950 shadow-sm">
            <HardHat className="h-5 w-5 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-white">
              BuildCore CMS
            </p>
            <p className="truncate text-[10px] font-semibold uppercase tracking-widest text-amber-400/90">
              
              {tr("Construction Mgmt")}
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden cursor-pointer"
          aria-label={tr("Close sidebar")}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) =>
            can(item.moduleKey, "read")
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.heading}>
              <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                {tr(group.heading)}
              </p>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition whitespace-nowrap ${
                        isActive
                          ? "bg-slate-800 text-white shadow-xs"
                          : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
                      }`}
                    >
                      <span
                        className={`h-4 w-0.5 rounded-full transition ${
                          isActive ? "bg-amber-400" : "bg-transparent"
                        }`}
                      />
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive
                            ? "text-amber-400"
                            : "text-slate-400 group-hover:text-slate-200"
                        }`}
                      />
                      <span className="truncate">{tr(item.label)}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* User Footer */}
      <div className="shrink-0 border-t border-slate-800 p-3.5">
        <div className="flex items-center gap-2.5 rounded-xl bg-slate-800/70 p-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-xs font-bold text-amber-300 border border-amber-500/30">
            {getInitials(user.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">{user.name}</p>
            <p className="truncate text-[11px] text-slate-400">{user.roleName}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title={tr("Sign out")}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-rose-300 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <SessionContext.Provider
      value={{
        user,
        settings,
        currencySymbol: resolveCurrencySymbol(settings.currencySymbol),
        can,
      }}
    >
      <div className="flex min-h-screen bg-slate-50">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 lg:border-r lg:border-slate-800">
          {renderSidebarContent()}
        </aside>

        {/* Mobile Drawer */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]" />
            <div
              className="relative z-10 w-64 max-w-[85vw] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {renderSidebarContent()}
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
          {/* Top Header */}
          <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden cursor-pointer"
                aria-label={tr("Open menu")}
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-400">
                  {settings.companyName}
                </p>
                <p className="truncate text-sm font-semibold text-slate-900">
                  {tr(activeNavItem?.label ?? "Construction Management")}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <LanguageSwitcher />
              {can("reports", "read") && (
                <Link
                  href="/reports"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-amber-600" />
                  
                  {tr("Export Reports")}
                </Link>
              )}

              {/* Notifications dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={openNotifications}
                  className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition cursor-pointer"
                  aria-label={tr("Notifications")}
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-bold text-white tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setNotifOpen(false)}
                    />
                    <div className="absolute right-0 z-40 mt-2 w-80 sm:w-96 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                          
                          {tr("System Alerts (")}{unreadCount}  {tr("unread)")}
                        </span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllRead}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 hover:text-amber-700 cursor-pointer"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            
                            {tr("Mark all read")}
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <p className="px-4 py-8 text-center text-xs text-slate-400">
                            
                            {tr("No notifications yet.")}
                          </p>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => markOneRead(n)}
                              className={`w-full px-4 py-3 text-left transition hover:bg-slate-50 cursor-pointer ${
                                n.isRead ? "bg-white opacity-75" : "bg-amber-50/40"
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                <span
                                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                    n.isRead
                                      ? "bg-slate-300"
                                      : n.type === "alert"
                                      ? "bg-rose-500"
                                      : n.type === "warning"
                                      ? "bg-amber-500"
                                      : n.type === "success"
                                      ? "bg-emerald-500"
                                      : "bg-sky-500"
                                  }`}
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold text-slate-900">
                                    {n.title}
                                  </p>
                                  <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">
                                    {n.message}
                                  </p>
                                </div>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <span className="hidden md:inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                {user.roleName}
              </span>
            </div>
          </header>

          {/* Page Content */}
          <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>
    </SessionContext.Provider>
  );
}
