import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  CheckCircle2,
  Navigation,
  Power,
  RefreshCw,
  Search,
  Truck,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { InteractiveMap } from "@/components/maps/InteractiveMap";
import { RequestTimeline } from "@/components/shared/RequestTimeline";
import { EmptyState, PriorityBadge, StatusBadge } from "@/components/shared/StatusBadges";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { CATEGORY_META, cn, formatRelativeTime, VEHICLE_LABELS } from "@/lib/utils";
import type {
  AppNotification,
  AssistanceRequest,
  IoTOverview,
  Priority,
  ProviderProfile,
  RequestStatus,
  StatusHistoryItem,
} from "@/types";

export function ProviderDashboard() {
  const [requests, setRequests] = useState<AssistanceRequest[]>([]);
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [myProvider, setMyProvider] = useState<ProviderProfile | null>(null);
  const [iot, setIot] = useState<IoTOverview | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [selected, setSelected] = useState<AssistanceRequest | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  selectedIdRef.current = selected?.id ?? null;

  const [history, setHistory] = useState<StatusHistoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [overridePriority, setOverridePriority] = useState<Priority>("medium");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [reqs, provs, meProv, iotRes, notifs] = await Promise.all([
        apiFetch<AssistanceRequest[]>("/api/requests"),
        apiFetch<ProviderProfile[]>("/api/providers"),
        apiFetch<{ provider: ProviderProfile }>("/api/providers/me").catch(() => null),
        apiFetch<IoTOverview>("/api/iot/overview"),
        apiFetch<AppNotification[]>("/api/admin/notifications"),
      ]);
      setRequests(reqs);
      setProviders(provs);
      if (meProv?.provider) setMyProvider(meProv.provider);
      setIot(iotRes);
      setNotifications(notifs);
      const activeId = selectedIdRef.current;
      if (activeId) {
        const refreshed = reqs.find((r) => r.id === activeId);
        if (refreshed) {
          setSelected(refreshed);
          setOverridePriority(refreshed.final_priority);
        }
      } else if (reqs.length > 0) {
        const first = reqs.find((r) => r.status === "delivered") || reqs[0];
        setSelected(first);
        setOverridePriority(first.final_priority);
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not load requests.");
    }
  }, []);

  useEffect(() => {
    loadAll();
    const timer = window.setInterval(loadAll, 10000);
    return () => window.clearInterval(timer);
  }, [loadAll]);

  useEffect(() => {
    if (!selected) return;
    apiFetch<{ history: StatusHistoryItem[] }>(`/api/requests/${selected.id}`)
      .then((res) => setHistory(res.history))
      .catch(() => setHistory([]));
  }, [selected?.id, selected?.status]);

  const filtered = useMemo(() => {
    return requests.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${r.reference_code} ${r.traveller_name} ${r.location_label} ${r.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requests, statusFilter, categoryFilter, search]);

  const responseChartData = useMemo(() => {
    const counts: Record<string, number[]> = {};
    requests.forEach((r) => {
      if (r.eta_minutes) {
        const key = CATEGORY_META[r.category]?.short || r.category;
        if (!counts[key]) counts[key] = [];
        counts[key].push(r.eta_minutes);
      }
    });
    return Object.entries(counts).map(([name, vals]) => ({
      name,
      avgEta: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length),
    }));
  }, [requests]);

  const transition = async (req: AssistanceRequest, target: RequestStatus, note: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      await apiFetch(`/api/requests/${req.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: target,
          note,
          final_priority: overridePriority,
          reviewed_by_provider: true,
        }),
      });
      setFeedback(`Updated ${req.reference_code} successfully.`);
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not update request.");
    } finally {
      setBusy(false);
    }
  };

  const toggleAvailability = async () => {
    if (!myProvider) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ provider: ProviderProfile }>(
        `/api/providers/${myProvider.id}/availability`,
        {
          method: "PATCH",
          body: JSON.stringify({ is_available: !myProvider.is_available }),
        }
      );
      setMyProvider(res.provider);
      setFeedback(`Availability updated to ${res.provider.is_available ? "Available" : "Offline"}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    await apiFetch(`/api/admin/notifications/${id}/read`, { method: "PATCH" }).catch(() => {});
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const canShowRoute = Boolean(
    selected &&
      myProvider &&
      !["delivery_failed", "queued_offline", "cancelled"].includes(selected.status)
  );

  return (
    <AppShell
      title="Provider Dashboard"
      subtitle="Review incoming simulated requests, confirm priority, and manage active routes."
      notifications={notifications}
      onMarkRead={handleMarkRead}
    >
      <div className="space-y-5">
        {/* Clean unit bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-foreground">
              <Truck className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-semibold text-foreground">{myProvider?.service_name || "Simulated Rescue Unit"}</div>
              <div className="text-xs text-muted-foreground">
                {myProvider?.base_label || "Bhongir Depot"} · {myProvider?.completed_jobs ?? 0} completed (demo) · Avg response {myProvider?.avg_response_min ?? "—"} min
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={loadAll}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            {myProvider && (
              <Button
                size="sm"
                variant={myProvider.is_available ? "navy" : "outline"}
                onClick={toggleAvailability}
                disabled={busy}
              >
                <Power className="h-3.5 w-3.5" />
                {myProvider.is_available ? "Available" : "Offline"}
              </Button>
            )}
          </div>
        </div>

        {feedback && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-900 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">
            {feedback}
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Map with road route */}
          <Card className="lg:col-span-6">
            <CardHeader className="pb-2">
              <CardTitle>Corridor map & simulated route</CardTitle>
              <CardDescription>Select a request to preview the driving route from your depot.</CardDescription>
            </CardHeader>
            <CardContent>
              <InteractiveMap
                heightClass="h-[360px]"
                requests={filtered}
                gateways={iot?.gateways || []}
                showGateways={false}
                providers={providers}
                onSelectRequest={(r) => {
                  setSelected(r);
                  setOverridePriority(r.final_priority);
                }}
                routeOrigin={canShowRoute && myProvider ? [myProvider.base_lat, myProvider.base_lng] : null}
                routeDestination={canShowRoute && selected ? [selected.lat, selected.lng] : null}
                routeOriginLabel={myProvider?.service_name || "Depot"}
                enableVehicleSimulation={canShowRoute && ["accepted", "in_progress"].includes(selected?.status || "")}
                autoPlaySimulation={selected?.status === "in_progress"}
              />
            </CardContent>
          </Card>

          {/* Request Action Card */}
          <Card className="lg:col-span-6">
            <CardHeader className="pb-2">
              <CardTitle>Selected request</CardTitle>
              <CardDescription>Confirm priority and update the status step by step.</CardDescription>
            </CardHeader>
            <CardContent>
              {!selected ? (
                <EmptyState icon={Truck} title="Select a request" description="Choose any row from the queue or map." />
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold">{selected.reference_code}</span>
                    <StatusBadge status={selected.status} />
                    <PriorityBadge priority={selected.final_priority} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {selected.traveller_name} · {VEHICLE_LABELS[selected.vehicle_type]} · {selected.location_label}
                  </p>

                  <div className="rounded-lg border border-border bg-muted/25 p-3 text-sm text-foreground">
                    {selected.description}
                  </div>

                  {/* Calm rule-based helper review */}
                  <div className="space-y-2 rounded-lg border border-border bg-background p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">Rule-based helper summary</span>
                      <span className="text-[11px] text-muted-foreground">Not a trained ML model</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{selected.ai_summary}</p>
                    {selected.ai_missing_info_flags.length > 0 && (
                      <div className="space-y-1">
                        {selected.ai_missing_info_flags.map((f) => (
                          <div key={f} className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{f}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center gap-3 pt-1">
                      <Label className="shrink-0 text-xs">Priority override:</Label>
                      <Select
                        className="h-8 text-xs"
                        value={overridePriority}
                        onChange={(e) => setOverridePriority(e.target.value as Priority)}
                      >
                        <option value="low">Low</option>
                        <option value="medium">Normal</option>
                        <option value="high">High</option>
                        <option value="critical">Urgent</option>
                      </Select>
                    </div>
                  </div>

                  {selected.status === "delivery_failed" ? (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                      This request was not delivered due to missing signal and cannot be acknowledged yet.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {selected.status === "delivered" && (
                        <>
                          <Button size="sm" variant="navy" onClick={() => transition(selected, "acknowledged", "Request seen by provider.")} disabled={busy}>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Mark seen
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => transition(selected, "declined", "Declined in demo queue.")} disabled={busy}>
                            <XCircle className="h-3.5 w-3.5" /> Decline
                          </Button>
                        </>
                      )}
                      {selected.status === "acknowledged" && (
                        <>
                          <Button size="sm" variant="navy" onClick={() => transition(selected, "accepted", "Accepted demo request.")} disabled={busy}>
                            <Truck className="h-3.5 w-3.5" /> Accept request
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => transition(selected, "declined", "Declined after review.")} disabled={busy}>
                            Decline
                          </Button>
                        </>
                      )}
                      {selected.status === "accepted" && (
                        <Button size="sm" variant="warning" onClick={() => transition(selected, "in_progress", "Demo vehicle is on the way.")} disabled={busy}>
                          <Navigation className="h-3.5 w-3.5" /> Start trip (sim)
                        </Button>
                      )}
                      {(selected.status === "accepted" || selected.status === "in_progress") && (
                        <Button size="sm" variant="navy" onClick={() => transition(selected, "completed", "Completed demo request.")} disabled={busy}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Mark completed
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Request progress</CardTitle>
            </CardHeader>
            <CardContent>
              {selected ? (
                <RequestTimeline request={selected} history={history} />
              ) : (
                <p className="text-sm text-muted-foreground">No request selected.</p>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Average ETA by category</CardTitle>
              <CardDescription>Minutes (calculated from demo database records).</CardDescription>
            </CardHeader>
            <CardContent className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={responseChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.2)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="avgEta" name="Avg ETA (min)" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>All requests ({filtered.length})</CardTitle>
                <CardDescription>Filter by status, category, or search by landmark.</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input className="h-8 w-44 pl-8 text-xs" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <Select className="h-8 w-36 text-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="all">All statuses</option>
                  <option value="delivered">Received</option>
                  <option value="acknowledged">Seen</option>
                  <option value="accepted">Accepted</option>
                  <option value="in_progress">On the way</option>
                  <option value="completed">Completed</option>
                  <option value="delivery_failed">Not delivered</option>
                </Select>
                <Select className="h-8 w-32 text-xs" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                  <option value="all">All types</option>
                  {Object.entries(CATEGORY_META).map(([k, v]) => (
                    <option key={k} value={k}>{v.short}</option>
                  ))}
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">Traveller</th>
                  <th className="py-2 pr-3">Need</th>
                  <th className="py-2 pr-3">Location</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Priority</th>
                  <th className="py-2 text-right">Updated</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => {
                      setSelected(r);
                      setOverridePriority(r.final_priority);
                    }}
                    className={cn(
                      "cursor-pointer border-b border-border/60 transition-colors hover:bg-muted/40",
                      selected?.id === r.id && "bg-blue-50/70 dark:bg-blue-500/10"
                    )}
                  >
                    <td className="py-2.5 pr-3 font-mono text-xs font-medium">{r.reference_code}</td>
                    <td className="py-2.5 pr-3">{r.traveller_name}</td>
                    <td className="py-2.5 pr-3">{CATEGORY_META[r.category]?.short}</td>
                    <td className="max-w-[200px] truncate py-2.5 pr-3 text-muted-foreground">{r.location_label}</td>
                    <td className="py-2.5 pr-3"><StatusBadge status={r.status} /></td>
                    <td className="py-2.5 pr-3"><PriorityBadge priority={r.final_priority} /></td>
                    <td className="py-2.5 text-right text-xs text-muted-foreground">{formatRelativeTime(r.updated_at)}</td>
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
