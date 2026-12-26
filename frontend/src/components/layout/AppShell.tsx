import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  Bell,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  Radio,
  Shield,
  Sun,
  Truck,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { cn, formatRelativeTime } from "@/lib/utils";
import { LogoMark } from "@/components/shared/StatusBadges";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { AppNotification, UserRole } from "@/types";

interface AppShellProps {
  title: string;
  subtitle?: string;
  notifications?: AppNotification[];
  onMarkRead?: (id: string) => void;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { to: "/traveller", label: "Traveller Portal", icon: Radio, roles: ["traveller", "provider", "admin"] },
  { to: "/provider", label: "Provider Console", icon: Truck, roles: ["provider", "admin"] },
  { to: "/admin", label: "Admin Control", icon: LayoutDashboard, roles: ["admin"] },
  { to: "/iot-simulation", label: "IoT & LoRa Lab", icon: Cpu, roles: ["traveller", "provider", "admin"] },
  { to: "/architecture", label: "System Architecture", icon: Network, roles: ["traveller", "provider", "admin"] },
];

export function AppShell({ title, subtitle, notifications = [], onMarkRead, children }: AppShellProps) {
  const { user, demoLogin, logout, backendOnline } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unread = notifications.filter((n) => !n.is_read).length;

  const handleQuickRole = async (role: UserRole) => {
    try {
      await demoLogin(role);
      navigate(role === "admin" ? "/admin" : role === "provider" ? "/provider" : "/traveller");
    } catch {
      navigate("/auth");
    }
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="space-y-5">
        <Link to="/" className="flex items-center gap-2.5 px-1.5 py-1">
          <LogoMark size="sm" />
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight">
                FuelRescue <span className="text-cyan-400">AI</span>
              </div>
              <div className="truncate text-[10px] font-medium text-muted-foreground">
                VISION HUNTERS • Demo
              </div>
            </div>
          )}
        </Link>

        <nav className="space-y-1">
          {NAV_ITEMS.filter((item) => !user || item.roles.includes(user.role)).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                    isActive
                      ? "bg-cyan-500/15 text-cyan-500 dark:text-cyan-300 border border-cyan-500/25"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground border border-transparent"
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
          <Link
            to="/"
            className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Home className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Public Landing</span>}
          </Link>
        </nav>

        {!collapsed && (
          <div className="rounded-xl border border-border bg-muted/35 p-2.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Demo Role Switch
              </span>
              <Shield className="h-3 w-3 text-cyan-400" />
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(["traveller", "provider", "admin"] as UserRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleQuickRole(r)}
                  className={cn(
                    "rounded-md py-1 text-[10px] font-semibold capitalize transition-colors",
                    user?.role === r
                      ? "bg-cyan-500 text-slate-950"
                      : "bg-background/80 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-border pt-3">
        {user && !collapsed && (
          <div className="rounded-lg bg-muted/40 px-2.5 py-2">
            <div className="truncate text-xs font-semibold">{user.full_name}</div>
            <div className="truncate text-[10px] text-muted-foreground capitalize">
              Role: {user.role} (Demo)
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            logout();
            navigate("/");
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <LogOut className="h-3.5 w-3.5" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 border-r border-border bg-card/85 backdrop-blur transition-all duration-200 lg:block",
          collapsed ? "w-[68px]" : "w-60"
        )}
      >
        {SidebarContent}
        <button
          type="button"
          aria-label="Toggle sidebar"
          onClick={() => setCollapsed((c) => !c)}
          className="absolute -right-3 top-14 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm hover:text-foreground"
        >
          {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        </button>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 h-full w-64 border-r border-border bg-card">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-2.5 top-2.5 rounded-lg p-1 text-muted-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-card/80 px-4 backdrop-blur lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button size="icon" variant="ghost" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Menu">
              <Menu className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-bold sm:text-base">{title}</h1>
                <Badge variant="orange" className="hidden sm:inline-flex">SIMULATED PROTOTYPE</Badge>
              </div>
              {subtitle && (
                <p className="hidden truncate text-[11px] text-muted-foreground sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={cn(
                "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold md:inline-flex",
                backendOnline
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                  : "border-rose-500/30 bg-rose-500/10 text-rose-400"
              )}
            >
              <Activity className="h-3 w-3" />
              {backendOnline ? "API Online" : "API Offline"}
            </span>

            <div className="relative">
              <Button size="icon" variant="outline" onClick={() => setNotifOpen((o) => !o)} aria-label="Notifications">
                <Bell className="h-4 w-4" />
                {unread > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-orange-500 px-1 text-[9px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </Button>
              {notifOpen && (
                <div className="absolute right-0 top-11 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold">Notifications</span>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-[11px] text-muted-foreground hover:text-foreground">
                      Close
                    </button>
                  </div>
                  <div className="max-h-72 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted-foreground">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => onMarkRead?.(n.id)}
                          className={cn(
                            "w-full rounded-lg border p-2.5 text-left transition-colors",
                            n.is_read ? "border-border bg-muted/20 opacity-70" : "border-cyan-500/30 bg-cyan-500/5"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold">{n.title}</span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {formatRelativeTime(n.created_at)}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-muted-foreground">{n.body}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <Button size="icon" variant="outline" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </header>

        <div className="border-b border-orange-500/20 bg-orange-500/5 px-4 py-1.5 text-center text-[11px] text-orange-600 dark:text-orange-300 lg:px-6">
          <strong>Student Prototype (NIAT TRILIGHT):</strong> All requests, locations, routes, AI rule classifications, and LoRa/gateway signals are simulated. No real emergency dispatch or fuel transactions occur.
        </div>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
