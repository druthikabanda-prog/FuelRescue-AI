import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RefreshCw, RotateCcw, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { InteractiveMap } from "@/components/maps/InteractiveMap";
import { DeviceStatusBadge, PriorityBadge, StatusBadge } from "@/components/shared/StatusBadges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import { CATEGORY_META, formatRelativeTime } from "@/lib/utils";
import type {
  AdminMetrics,
  AppNotification,
  AssistanceRequest,
  IoTOverview,
  ProviderProfile,
  UserProfile,
} from "@/types";

const PIE_COLORS = ["#06b6d4", "#f97316", "#10b981", "#8b5cf6", "#ef4444"];

export function AdminDashboard() {
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [requests, setRequests] = useState<AssistanceRequest[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [iot, setIot] = useState<IoTOverview | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [m, r, u, p, i, n] = await Promise.all([
        apiFetch<AdminMetrics>("/api/admin/metrics"),
        apiFetch<AssistanceRequest[]>("/api/requests"),
        apiFetch<UserProfile[]>("/api/admin/users"),
        apiFetch<ProviderProfile[]>("/api/providers"),
        apiFetch<IoTOverview>("/api/iot/overview"),
        apiFetch<AppNotification[]>("/api/admin/notifications"),
      ]);
      setMetrics(m);
      setRequests(r);
      setUsers(u);
      setProviders(p);
      setIot(i);
      setNotifications(n);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not load dashboard metrics.");
    }
  }, []);

  useEffect(() => {
    loadAll();
    const timer = window.setInterval(loadAll, 12000);
    return () => window.clearInterval(timer);
  }, [loadAll]);

  const handleResetDemo = async () => {
    if (!window.confirm("Reset all simulated requests, relays, and logs back to the starting demo data?")) return;
    setBusy(true);
    setMsg(null);
    try {
      await apiFetch("/api/admin/reset-demo", { method: "POST" });
      setMsg("Demo data has been reset to the default sample records.");
      await loadAll();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Reset failed.");
    } finally {
      setBusy(false);
    }
  };

  const toggleGateway = async (id: string, nextStatus: "online" | "offline" | "degraded") => {
    await apiFetch(`/api/iot/gateways/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadAll();
  };

  const handleMarkRead = async (id: string) => {
    await apiFetch(`/api/admin/notifications/${id}/read`, { method: "PATCH" }).catch(() => {});
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const k = metrics?.kpis;
  const kpiCards = [
    { label: "Total requests", value: k?.total_requests ?? "—" },
    { label: "Pending", value: k?.pending_requests ?? "—" },
    { label: "Active", value: k?.active_cases ?? "—" },
    { label: "Completed", value: k?.completed_requests ?? "—" },
    { label: "Delivery rate", value: k ? `${k.delivery_success_rate_pct}%` : "—" },
    { label: "Failed messages", value: k?.comm_failure_count ?? "—" },
    { label: "Avg response", value: k?.avg_acknowledgement_min != null ? `${k.avg_acknowledgement_min} min` : "—" },
    { label: "Relays online", value: k ? `${k.online_gateways}/${k.total_gateways}` : "—" },
  ];

  const categoryChart = (metrics?.charts.by_category || []).map((c) => ({
    name: CATEGORY_META[c.category as keyof typeof CATEGORY_META]?.short || c.category,
    count: c.count,
  }));

  const scenarioChart = (metrics?.charts.by_scenario || []).map((s) => ({
    name: s.scenario.replace(/_/g, " "),
    value: s.count,
  }));

  return (
    <AppShell
      title="Admin Dashboard"
      subtitle="Totals calculated directly from the prototype database (simulated data)."
      notifications={notifications}
      onMarkRead={handleMarkRead}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">
            Source: <span className="font-medium text-foreground">{metrics?.data_source || "Loading…"}</span>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={loadAll}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            <Button size="sm" variant="destructive" onClick={handleResetDemo} disabled={busy}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset demo data
            </Button>
          </div>
        </div>

        {msg && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-900 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">
            {msg}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {kpiCards.map((card) => (
            <Card key={card.label}>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">{card.label}</div>
                <div className="mt-1.5 text-2xl font-bold text-foreground">{card.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader className="pb-2">
              <CardTitle>Corridor map (requests, depots & relays)</CardTitle>
              <CardDescription>Overview of all simulated requests and coverage zones along NH-163.</CardDescription>
            </CardHeader>
            <CardContent>
              <InteractiveMap
                heightClass="h-[360px]"
                requests={requests}
                gateways={iot?.gateways || []}
                providers={providers}
                showCoverageRings
              />
            </CardContent>
          </Card>

          <div className="space-y-5 lg:col-span-5">
            <Card>
              <CardHeader className="pb-1">
                <CardTitle>Requests by type</CardTitle>
              </CardHeader>
              <CardContent className="h-[168px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.2)" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#64748B" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#64748B" }} />
                    <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="count" fill="#f97316" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle>By connection mode</CardTitle>
              </CardHeader>
              <CardContent className="h-[168px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={scenarioChart} dataKey="value" nameKey="name" innerRadius={36} outerRadius={62} paddingAngle={2}>
                      {scenarioChart.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Virtual relay controls</CardTitle>
              <CardDescription>Simulate a relay station going weak or offline.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {(iot?.gateways || []).map((gw) => (
                <div key={gw.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 p-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold">{gw.gateway_code}</span>
                      <DeviceStatusBadge status={gw.status} />
                    </div>
                    <div className="text-xs text-muted-foreground">{gw.name}</div>
                  </div>
                  <div className="flex gap-1">
                    {(["online", "degraded", "offline"] as const).map((st) => (
                      <Button
                        key={st}
                        size="sm"
                        variant={gw.status === st ? (st === "offline" ? "destructive" : "navy") : "outline"}
                        className="h-7 px-2 text-xs capitalize"
                        onClick={() => toggleGateway(gw.id, st)}
                      >
                        {st === "degraded" ? "weak" : st}
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Accounts ({users.length})</CardTitle>
                  <CardDescription>Simulated users and demo providers.</CardDescription>
                </div>
                <Users className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {users.map((u) => (
                <div key={u.id} className="flex items-center justify-between rounded-lg border border-border bg-muted/20 px-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-foreground">{u.full_name}</div>
                    <div className="truncate text-xs text-muted-foreground">{u.email}</div>
                  </div>
                  <Badge variant={u.role === "admin" ? "orange" : u.role === "provider" ? "default" : "slate"}>
                    {u.role}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">Traveller</th>
                  <th className="py-2 pr-3">Connection</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Priority</th>
                  <th className="py-2 text-right">Submitted</th>
                </tr>
              </thead>
              <tbody>
                {requests.slice(0, 12).map((r) => (
                  <tr key={r.id} className="border-b border-border/60">
                    <td className="py-2.5 pr-3 font-mono text-xs font-medium">{r.reference_code}</td>
                    <td className="py-2.5 pr-3">{r.traveller_name}</td>
                    <td className="py-2.5 pr-3 text-muted-foreground">{r.comm_scenario.replace(/_/g, " ")}</td>
                    <td className="py-2.5 pr-3"><StatusBadge status={r.status} /></td>
                    <td className="py-2.5 pr-3"><PriorityBadge priority={r.final_priority} /></td>
                    <td className="py-2.5 text-right text-xs text-muted-foreground">{formatRelativeTime(r.submitted_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
