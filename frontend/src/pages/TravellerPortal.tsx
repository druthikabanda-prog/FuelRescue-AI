import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  MapPin,
  Radio,
  RefreshCw,
  Send,
  WifiOff,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { InteractiveMap } from "@/components/maps/InteractiveMap";
import { RequestTimeline } from "@/components/shared/RequestTimeline";
import { EmptyState, PriorityBadge, StatusBadge } from "@/components/shared/StatusBadges";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { classifyLocallyRuleBased } from "@/lib/aiClassifier";
import { CATEGORY_META, cn, formatRelativeTime, SCENARIO_META, VEHICLE_LABELS } from "@/lib/utils";
import type {
  AppNotification,
  AssistanceCategory,
  AssistanceRequest,
  CommScenario,
  IoTOverview,
  ProviderProfile,
  StatusHistoryItem,
  VehicleType,
} from "@/types";

const PRESET_LOCATIONS = [
  { label: "Aurora University, Bhongir", lat: 17.5146, lng: 78.888 },
  { label: "Bibinagar Toll Plaza, NH-163", lat: 17.4662, lng: 78.795 },
  { label: "Yadagirigutta Link Road", lat: 17.588, lng: 78.943 },
  { label: "Remote stretch past Alair (no signal test)", lat: 17.6915, lng: 79.132 },
];

export function TravellerPortal() {
  const [requests, setRequests] = useState<AssistanceRequest[]>([]);
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [iot, setIot] = useState<IoTOverview | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [selectedReq, setSelectedReq] = useState<AssistanceRequest | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  selectedIdRef.current = selectedReq?.id ?? null;

  const [history, setHistory] = useState<StatusHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [showHelperDetails, setShowHelperDetails] = useState(false);
  const [mobileTab, setMobileTab] = useState<"request" | "track">("request");

  // Simple form state
  const [lat, setLat] = useState(17.5146);
  const [lng, setLng] = useState(78.888);
  const [locationLabel, setLocationLabel] = useState("Aurora University, Bhongir");
  const [vehicleType, setVehicleType] = useState<VehicleType>("hatchback");
  const [category, setCategory] = useState<AssistanceCategory>("fuel_delivery");
  const [description, setDescription] = useState(
    "Ran out of petrol near Aurora University outer turn on NH-163. Parked safely with hazard lights on."
  );
  const [commScenario, setCommScenario] = useState<CommScenario>("internet_available");

  const aiPreview = useMemo(
    () => classifyLocallyRuleBased(description, category, vehicleType, locationLabel, commScenario),
    [description, category, vehicleType, locationLabel, commScenario]
  );

  const loadData = useCallback(async () => {
    try {
      const [reqs, provs, iotRes, notifs] = await Promise.all([
        apiFetch<AssistanceRequest[]>("/api/requests?mine_only=true"),
        apiFetch<ProviderProfile[]>("/api/providers"),
        apiFetch<IoTOverview>("/api/iot/overview"),
        apiFetch<AppNotification[]>("/api/admin/notifications"),
      ]);
      setRequests(reqs);
      setProviders(provs);
      setIot(iotRes);
      setNotifications(notifs);
      const activeId = selectedIdRef.current;
      if (reqs.length > 0 && !activeId) {
        setSelectedReq(reqs[0]);
      } else if (activeId) {
        const refreshed = reqs.find((r) => r.id === activeId);
        if (refreshed) setSelectedReq(refreshed);
      }
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not load your requests. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const timer = window.setInterval(loadData, 10000);
    return () => window.clearInterval(timer);
  }, [loadData]);

  useEffect(() => {
    if (!selectedReq) return;
    apiFetch<{ history: StatusHistoryItem[] }>(`/api/requests/${selectedReq.id}`)
      .then((res) => setHistory(res.history))
      .catch(() => setHistory([]));
  }, [selectedReq?.id, selectedReq?.status]);

  // Road-following route origin when tracking an active/accepted/delivered request
  const assignedProvider = useMemo(() => {
    if (!selectedReq || ["delivery_failed", "queued_offline", "cancelled"].includes(selectedReq.status)) {
      return null;
    }
    return (
      providers.find((p) => p.id === selectedReq.assigned_provider_id) ||
      providers[0] ||
      null
    );
  }, [selectedReq, providers]);

  const showRouteTracking = Boolean(
    selectedReq &&
      assignedProvider &&
      ["accepted", "in_progress", "completed"].includes(selectedReq.status)
  );

  const handleSubmitSOS = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setBanner(null);
    try {
      const res = await apiFetch<{
        request: AssistanceRequest;
        simulation: { error_reason: string | null; channel: string };
      }>("/api/requests", {
        method: "POST",
        body: JSON.stringify({
          vehicle_type: vehicleType,
          category,
          description,
          lat,
          lng,
          location_label: locationLabel,
          comm_scenario: commScenario,
        }),
      });
      setSelectedReq(res.request);
      setMobileTab("track");
      if (res.request.status === "delivery_failed") {
        setBanner({
          kind: "error",
          text: `${res.request.reference_code} could not be delivered because there is no signal or relay nearby. You can retry when a connection is available.`,
        });
      } else {
        setBanner({
          kind: "success",
          text: `Request ${res.request.reference_code} was received (simulated). You can track its progress below.`,
        });
      }
      await loadData();
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not send request. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (req: AssistanceRequest) => {
    setBusyId(req.id);
    try {
      await apiFetch(`/api/requests/${req.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "cancelled", note: "Cancelled by traveller." }),
      });
      setBanner({ kind: "success", text: `Request ${req.reference_code} was cancelled.` });
      await loadData();
    } catch (err) {
      setBanner({ kind: "error", text: err instanceof Error ? err.message : "Could not cancel request." });
    } finally {
      setBusyId(null);
    }
  };

  const handleRetry = async (req: AssistanceRequest, targetScenario: CommScenario) => {
    setBusyId(req.id);
    try {
      const res = await apiFetch<{ request: AssistanceRequest }>(`/api/requests/${req.id}/retry-delivery`, {
        method: "POST",
        body: JSON.stringify({ comm_scenario: targetScenario }),
      });
      setSelectedReq(res.request);
      setBanner({
        kind: res.request.status === "delivered" ? "success" : "error",
        text:
          res.request.status === "delivered"
            ? `Retry succeeded! Request ${req.reference_code} has now been received.`
            : "Still no signal. Request remains saved as not delivered.",
      });
      await loadData();
    } catch (err) {
      setBanner({ kind: "error", text: err instanceof Error ? err.message : "Retry failed." });
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkRead = async (id: string) => {
    await apiFetch(`/api/admin/notifications/${id}/read`, { method: "PATCH" }).catch(() => {});
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  return (
    <AppShell
      title="Traveller Portal"
      subtitle="Confirm your location, request simulated roadside help, and follow progress."
      notifications={notifications}
      onMarkRead={handleMarkRead}
    >
      <div className="space-y-5">
        {banner && (
          <div
            className={cn(
              "flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm",
              banner.kind === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
                : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
            )}
          >
            <div className="flex items-start gap-2">
              {banner.kind === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button type="button" onClick={() => setBanner(null)} className="shrink-0 text-xs underline opacity-80 hover:opacity-100">
              Dismiss
            </button>
          </div>
        )}

        {/* Mobile switcher for effortless phone UX */}
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-card p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab("request")}
            className={cn(
              "rounded-md py-2 text-xs font-semibold transition-colors",
              mobileTab === "request" ? "bg-cyan-500 text-slate-950" : "text-muted-foreground"
            )}
          >
            Request help
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("track")}
            className={cn(
              "rounded-md py-2 text-xs font-semibold transition-colors",
              mobileTab === "track" ? "bg-cyan-500 text-slate-950" : "text-muted-foreground"
            )}
          >
            Map & tracking ({requests.length})
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Request Form */}
          <Card className={cn("lg:col-span-5", mobileTab !== "request" && "hidden lg:block")}>
            <CardHeader>
              <CardTitle>Request roadside assistance</CardTitle>
              <CardDescription>Fill in these quick details to send a simulated request.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmitSOS} className="space-y-4">
                {/* Step 1: Location */}
                <div className="space-y-1.5">
                  <Label>1. Where are you?</Label>
                  <Input
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                    placeholder="Nearest landmark or road name"
                    required
                  />
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {PRESET_LOCATIONS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setLat(p.lat);
                          setLng(p.lng);
                          setLocationLabel(p.label.replace(" (no signal test)", ""));
                          if (p.label.includes("no signal")) setCommScenario("no_gateway");
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1 text-[11px] text-muted-foreground hover:border-primary hover:text-foreground"
                      >
                        <MapPin className="h-3 w-3" />
                        {p.label.split(",")[0]}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Coordinates (simulated): {lat.toFixed(4)}, {lng.toFixed(4)} — tap the map to adjust.
                  </p>
                </div>

                {/* Step 2: Vehicle & issue */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>2. Vehicle type</Label>
                    <Select value={vehicleType} onChange={(e) => setVehicleType(e.target.value as VehicleType)}>
                      {Object.entries(VEHICLE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>What do you need?</Label>
                    <Select value={category} onChange={(e) => setCategory(e.target.value as AssistanceCategory)}>
                      {Object.entries(CATEGORY_META).map(([k, v]) => (
                        <option key={k} value={k}>{v.label}</option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label>Short description</Label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    placeholder="Example: Out of petrol near the toll gate, parked safely."
                  />
                </div>

                {/* Step 3: Connection simulation */}
                <div className="space-y-1.5">
                  <Label>3. Connection test (simulation)</Label>
                  <div className="grid gap-2">
                    {(["internet_available", "gateway_reachable", "no_gateway"] as CommScenario[]).map((sc) => {
                      const meta = SCENARIO_META[sc];
                      const active = commScenario === sc;
                      return (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => setCommScenario(sc)}
                          className={cn(
                            "rounded-lg border px-3 py-2 text-left transition-colors",
                            active
                              ? sc === "no_gateway"
                                ? "border-red-400 bg-red-50/70 dark:border-red-500/50 dark:bg-red-500/10"
                                : "border-primary bg-blue-50/70 dark:bg-blue-500/15"
                              : "border-border bg-card hover:bg-muted/40"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground">{meta.label}</span>
                            <span className={cn("rounded border px-1.5 py-0.5 text-[10px] font-medium", meta.badgeClass)}>
                              {meta.short}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">{meta.expectedOutcome}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Subtle collapsible rule-based helper */}
                <div className="rounded-lg border border-border bg-muted/25">
                  <button
                    type="button"
                    onClick={() => setShowHelperDetails((v) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <span className="flex items-center gap-2">
                      Suggested priority:
                      <PriorityBadge priority={aiPreview.suggested_priority} />
                    </span>
                    <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showHelperDetails && "rotate-180")} />
                  </button>
                  {showHelperDetails && (
                    <div className="space-y-1.5 border-t border-border px-3 py-2.5 text-xs text-muted-foreground">
                      <p>Checked using simple keyword rules (not a trained ML model). An operator always reviews your request.</p>
                      {aiPreview.missing_info_flags.map((flag) => (
                        <div key={flag} className="flex items-start gap-1.5 text-amber-700 dark:text-amber-300">
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{flag}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Button
                  type="submit"
                  variant={commScenario === "no_gateway" ? "destructive" : "warning"}
                  className="w-full"
                  size="lg"
                  disabled={submitting}
                >
                  <Send className="h-4 w-4" />
                  {submitting ? "Sending request…" : "Send simulated request"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Map & Live Tracking */}
          <div className={cn("space-y-5 lg:col-span-7", mobileTab !== "track" && "hidden lg:block")}>
            <Card>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>
                      {showRouteTracking ? "Live route tracking (simulated)" : "Confirm location on map"}
                    </CardTitle>
                    <CardDescription>
                      {showRouteTracking
                        ? "Road-following route from the assigned demo unit to your pin."
                        : "Tap anywhere on the map or drag the navy pin to adjust your position."}
                    </CardDescription>
                  </div>
                  <Button size="sm" variant="outline" onClick={loadData}>
                    <RefreshCw className="h-3.5 w-3.5" /> Refresh
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <InteractiveMap
                  center={[lat, lng]}
                  zoom={12}
                  heightClass="h-[340px] sm:h-[380px]"
                  requests={[]}
                  gateways={iot?.gateways || []}
                  showGateways={false}
                  selectedLocation={
                    showRouteTracking && selectedReq
                      ? [selectedReq.lat, selectedReq.lng]
                      : [lat, lng]
                  }
                  pickable={!showRouteTracking}
                  onPickLocation={(newLat, newLng) => {
                    setLat(newLat);
                    setLng(newLng);
                  }}
                  routeOrigin={
                    showRouteTracking && assignedProvider
                      ? [assignedProvider.base_lat, assignedProvider.base_lng]
                      : null
                  }
                  routeDestination={
                    showRouteTracking && selectedReq
                      ? [selectedReq.lat, selectedReq.lng]
                      : null
                  }
                  routeOriginLabel={assignedProvider?.service_name || "Demo assistance unit"}
                  enableVehicleSimulation={showRouteTracking}
                  autoPlaySimulation={selectedReq?.status === "in_progress"}
                />
              </CardContent>
            </Card>

            {/* Selected Request Status Card (acts like a crisp bottom panel on mobile) */}
            {selectedReq ? (
              <Card className={cn(selectedReq.status === "delivery_failed" && "border-red-300 dark:border-red-500/40")}>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle>{selectedReq.reference_code}</CardTitle>
                        <StatusBadge status={selectedReq.status} />
                        <PriorityBadge priority={selectedReq.final_priority} />
                      </div>
                      <CardDescription className="mt-1">
                        {CATEGORY_META[selectedReq.category]?.label} · {selectedReq.location_label}
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedReq.status === "delivery_failed" && (
                        <>
                          <Button
                            size="sm"
                            variant="navy"
                            onClick={() => handleRetry(selectedReq, "gateway_reachable")}
                            disabled={busyId === selectedReq.id}
                          >
                            <Radio className="h-3.5 w-3.5" /> Retry via relay
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleRetry(selectedReq, "internet_available")}
                            disabled={busyId === selectedReq.id}
                          >
                            Retry with internet
                          </Button>
                        </>
                      )}
                      {!["completed", "cancelled", "declined"].includes(selectedReq.status) && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleCancel(selectedReq)}
                          disabled={busyId === selectedReq.id}
                        >
                          <XCircle className="h-3.5 w-3.5" /> Cancel
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {selectedReq.status === "delivery_failed" && (
                    <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                      <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        <strong>Not delivered yet.</strong> No internet or relay station was reachable during this simulation. Assistance providers cannot see it until a retry succeeds.
                      </span>
                    </div>
                  )}
                  {selectedReq.eta_minutes && !["completed", "cancelled", "delivery_failed"].includes(selectedReq.status) && (
                    <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
                      <span className="text-muted-foreground">Estimated arrival (simulated)</span>
                      <span className="font-semibold text-foreground">About {selectedReq.eta_minutes} minutes</span>
                    </div>
                  )}
                  <RequestTimeline request={selectedReq} history={history} />
                </CardContent>
              </Card>
            ) : (
              !loading && (
                <EmptyState
                  icon={MapPin}
                  title="No requests yet"
                  description="Send a simulated request to track its status and route here."
                />
              )
            )}
          </div>
        </div>

        {/* Clean Request History Table */}
        <Card>
          <CardHeader>
            <CardTitle>Your requests ({requests.length})</CardTitle>
            <CardDescription>Tap any row to view its tracking timeline and map route.</CardDescription>
          </CardHeader>
          <CardContent>
            {requests.length === 0 ? (
              <EmptyState icon={MapPin} title="No requests yet" description="Your submitted demo requests will appear here." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                      <th className="py-2.5 pr-4">ID</th>
                      <th className="py-2.5 pr-4">Need</th>
                      <th className="py-2.5 pr-4">Location</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((r) => (
                      <tr
                        key={r.id}
                        onClick={() => {
                          setSelectedReq(r);
                          setMobileTab("track");
                        }}
                        className={cn(
                          "cursor-pointer border-b border-border/60 transition-colors hover:bg-muted/40",
                          selectedReq?.id === r.id && "bg-blue-50/70 dark:bg-blue-500/10"
                        )}
                      >
                        <td className="py-3 pr-4 font-mono text-xs font-medium">{r.reference_code}</td>
                        <td className="py-3 pr-4">{CATEGORY_META[r.category]?.short || r.category}</td>
                        <td className="max-w-[240px] truncate py-3 pr-4 text-muted-foreground">{r.location_label}</td>
                        <td className="py-3 pr-4"><StatusBadge status={r.status} /></td>
                        <td className="py-3 text-right text-xs text-muted-foreground">{formatRelativeTime(r.updated_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
