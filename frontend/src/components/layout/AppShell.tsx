import React, { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bell,
  Camera,
  CheckCheck,
  ClipboardList,
  Globe,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { DEMO_MODE, useAuth } from "@/lib/auth";
import { Locale, useI18n } from "@/lib/i18n";
import { cn, formatDateTime } from "@/lib/utils";
import { CivicAIChatWidget } from "@/components/chat/CivicAIChatWidget";
import type { NotificationItem } from "@/types/complaint";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { locale, setLocale, t } = useI18n();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const loadNotifications = async () => {
    try {
      const data = await api.listNotifications();
      setNotifications(data);
    } catch {
      // silent fail if backend is starting
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // ignore
    }
  };

  const role = user?.role || "citizen";

  const navItems = [
    { to: "/dashboard", label: t("navDashboard"), icon: LayoutDashboard, roles: ["citizen", "officer", "admin"] },
    { to: "/report", label: t("navReport"), icon: Camera, roles: ["citizen", "officer", "admin"] },
    { to: "/track", label: t("navTrack"), icon: Search, roles: ["citizen", "officer", "admin"] },
    { to: "/my-complaints", label: t("navHistory"), icon: History, roles: ["citizen", "officer", "admin"] },
    { to: "/map", label: t("navMap"), icon: MapPin, roles: ["citizen", "officer", "admin"] },
    { to: "/officer", label: t("navOfficer"), icon: ClipboardList, roles: ["officer", "admin"] },
    { to: "/analytics", label: t("navAnalytics"), icon: BarChart3, roles: ["admin"] },
  ].filter((item) => item.roles.includes(role));

  return (
    <div className="min-h-screen bg-civic-surface text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-civic-navy text-white border-r border-civic-navy-light">
        <Link
          to="/"
          className="flex items-center gap-3 px-6 py-5 border-b border-white/10 hover:bg-white/5 transition-colors"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-emerald-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-semibold tracking-tight">{t("appName")}</div>
            <div className="text-[11px] text-slate-300">{t("tagline")}</div>
          </div>
        </Link>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-white/15 text-white shadow-sm"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          {user ? (
            <div className="rounded-lg bg-white/10 px-3 py-2.5 text-xs">
              <div className="font-semibold text-white truncate">{user.name}</div>
              <div className="text-[11px] text-emerald-300 capitalize">{user.role} Account</div>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate("/login");
                }}
                className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-slate-300 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="flex items-center justify-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In / Switch Role
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-civic-border px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link to="/" className="flex items-center gap-2 lg:hidden">
              <ShieldCheck className="h-5 w-5 text-civic-navy" />
              <span className="font-semibold text-civic-navy">{t("appName")}</span>
            </Link>
            {DEMO_MODE && <span className="hidden sm:inline-flex items-center rounded-full bg-civic-green-soft px-2.5 py-0.5 text-xs font-medium text-civic-green border border-emerald-200">
              {t("demoBadge")}
            </span>}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 rounded-lg border border-civic-border bg-white px-2.5 py-1.5 text-xs">
              <Globe className="h-3.5 w-3.5 text-slate-500" />
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
                aria-label="Select language"
                className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="en">EN</option>
                <option value="hi">HI (हिंदी)</option>
                <option value="mr">MR (मराठी)</option>
              </select>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  if (!notifOpen) loadNotifications();
                }}
                className="relative rounded-lg border border-civic-border bg-white p-2 text-slate-600 hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-civic-navy text-[10px] font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] sm:w-96 rounded-xl border border-civic-border bg-white shadow-elevated z-50 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-civic-border px-4 py-3">
                    <span className="text-xs font-semibold text-civic-navy">
                      {t("notifications")}
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-civic-blue hover:underline"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        {t("markAllRead")}
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="py-8 text-center text-xs text-slate-500">
                        {t("noNotifications")}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={cn(
                            "px-4 py-3 text-xs",
                            !n.is_read ? "bg-blue-50/40" : "bg-white"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-800">Update</span>
                            <span className="text-[10px] text-slate-400">
                              {formatDateTime(n.created_at)}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-600 leading-relaxed">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {!user && (
              <Link
                to="/login"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-civic-navy px-3 py-1.5 text-xs font-medium text-white hover:bg-civic-navy-light"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
            )}
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-civic-border bg-civic-navy text-white px-4 py-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
                      isActive ? "bg-white/15 text-white" : "text-slate-300 hover:bg-white/10"
                    )
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            {user && (
              <button type="button" className="flex items-center gap-3 px-3 py-2 text-sm"
                onClick={() => { logout(); navigate("/login"); }}>
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            )}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
        <CivicAIChatWidget />
      </div>
    </div>
  );
}
