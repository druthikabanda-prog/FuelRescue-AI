import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Battery, CheckCircle2, RefreshCw, Send, Signal, WifiOff } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { InteractiveMap } from "@/components/maps/InteractiveMap";
import { DeviceStatusBadge } from "@/components/shared/StatusBadges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn, formatDateTime, SCENARIO_META } from "@/lib/utils";
import type { CommScenario, IoTOverview } from "@/types";

interface HardwareSpec {
  status: string;
  allow_live_hardware_ingest: boolean;
  recommended_hardware_stack: string[];
  endpoint: string;
  required_header: string;
  compliance_note: string;
  sample_payload: Record<string, unknown>;
}

export function IoTSimulationPage() {
  const { user } = useAuth();
  const [iot, setIot] = useState<IoTOverview | null>(null);
  const [hwSpec, setHwSpec] = useState<HardwareSpec | null>(null);
  const [selectedDevice, setSelectedDevice] = useState("");
  const [scenario, setScenario] = useState<CommScenario>("gateway_reachable");
  const [simResult, setSimResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    const [o, spec] = await Promise.all([
      apiFetch<IoTOverview>("/api/iot/overview"),
      apiFetch<HardwareSpec>("/api/hardware/spec"),
    ]);
    setIot(o);
    setHwSpec(spec);
    if (o.devices.length > 0) {
      setSelectedDevice((prev) => prev || o.devices[0].id);
    }
  }, []);

  useEffect(() => {
    loadData();
    const t = window.setInterval(loadData, 10000);
    return () => window.clearInterval(t);
  }, [loadData]);

  const latencySeries = useMemo(() => {
    if (!iot) return [];
    return iot.message_logs
      .filter((m) => m.latency_ms !== null)
      .slice(0, 16)
      .reverse()
      .map((m, i) => ({
        idx: `#${i + 1}`,
        latency: m.latency_ms,
      }));
  }, [iot]);

  const sendSimulatedPacket = async () => {
    if (!selectedDevice) return;
    setBusy(true);
    setSimResult(null);
    try {
      const dev = iot?.devices.find((d) => d.id === selectedDevice);
      const res = await apiFetch<{
        simulation: {
          delivery_status: string;
          channel: string;
          latency_ms: number | null;
          rssi_dbm: number | null;
          error_reason: string | null;
        };
      }>("/api/iot/simulate-packet", {
        method: "POST",
        body: JSON.stringify({
          device_id: selectedDevice,
          scenario,
          lat: dev?.last_lat ?? 17.5146,
          lng: dev?.last_lng ?? 78.888,
          note: "IoT Lab manual packet test",
        }),
      });
      const s = res.simulation;
      if (s.delivery_status === "delivered") {
        setSimResult({
          ok: true,
          text: `Delivered (simulated) via ${s.channel} — ${s.latency_ms} ms delay, ${s.rssi_dbm} dBm.`,
        });
      } else {
        setSimResult({
          ok: false,
          text: `Not delivered: ${s.error_reason}`,
        });
      }
      await loadData();
    } catch (err) {
      setSimResult({
        ok: false,
        text: err instanceof Error ? err.message : "Sign in using demo mode to run a packet test.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell
      title="IoT & Radio Lab"
      subtitle="Technical section for virtual relays, simulated devices, packet logs, and hardware specs."
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-sm">
          <p className="text-xs text-muted-foreground">
            All devices, relays, signal strengths, and messages on this page are <strong className="text-foreground">simulated in software</strong>. A web browser alone cannot send real LoRa radio signals.
          </p>
          <Button size="sm" variant="outline" onClick={loadData}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">Total messages</div>
              <div className="mt-1 text-2xl font-bold">{iot?.stats.total_messages ?? "—"}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">Success rate</div>
              <div className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                {iot ? `${iot.stats.delivery_success_rate_pct}%` : "—"}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">Average delay (sim)</div>
              <div className="mt-1 text-2xl font-bold">{iot?.stats.avg_latency_ms ? `${iot.stats.avg_latency_ms} ms` : "—"}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">Failed messages</div>
              <div className="mt-1 text-2xl font-bold text-red-700 dark:text-red-300">{iot?.stats.failed_messages ?? "—"}</div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Send a test message</CardTitle>
              <CardDescription>Simulate a message under any of the three connection modes.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <Label>Simulated device</Label>
                <Select value={selectedDevice} onChange={(e) => setSelectedDevice(e.target.value)}>
                  {(iot?.devices || []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.device_code} — {d.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Connection scenario</Label>
                {(["internet_available", "gateway_reachable", "no_gateway"] as CommScenario[]).map((sc) => {
                  const meta = SCENARIO_META[sc];
                  return (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setScenario(sc)}
                      className={cn(
                        "w-full rounded-lg border p-3 text-left transition-colors",
                        scenario === sc
                          ? sc === "no_gateway"
                            ? "border-red-400 bg-red-50/70 dark:border-red-500/40 dark:bg-red-500/10"
                            : "border-primary bg-blue-50/70 dark:bg-blue-500/15"
                          : "border-border bg-card hover:bg-muted/40"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span>{meta.label}</span>
                        <Badge variant={sc === "no_gateway" ? "rose" : sc === "gateway_reachable" ? "default" : "emerald"}>
                          {meta.short}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">{meta.description}</p>
                    </button>
                  );
                })}
              </div>
              <Button
                className="w-full"
                variant={scenario === "no_gateway" ? "destructive" : "navy"}
                onClick={sendSimulatedPacket}
                disabled={busy || !user}
              >
                <Send className="h-4 w-4" />
                {busy ? "Sending…" : user ? "Send simulated packet" : "Sign in to run test"}
              </Button>
              {simResult && (
                <div
                  className={cn(
                    "flex items-start gap-2 rounded-lg border p-3 text-xs",
                    simResult.ok
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
                      : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
                  )}
                >
                  {simResult.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />}
                  <span>{simResult.text}</span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader className="pb-2">
              <CardTitle>Virtual relay coverage (simulated)</CardTitle>
              <CardDescription>Conceptual coverage zones for the four demo stations near Bhongir.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <InteractiveMap heightClass="h-[260px]" gateways={iot?.gateways || []} showCoverageRings />
              <div className="h-[150px]">
                <div className="mb-1 text-xs font-medium text-muted-foreground">Simulated message delay (ms)</div>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={latencySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.2)" />
                    <XAxis dataKey="idx" tick={{ fontSize: 10, fill: "#64748B" }} />
                    <YAxis tick={{ fontSize: 10, fill: "#64748B" }} />
                    <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    <Area type="monotone" dataKey="latency" stroke="#22d3ee" fill="rgba(34,211,238,0.18)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(iot?.devices || []).map((d) => (
            <Card key={d.id}>
              <CardContent className="space-y-2 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold">{d.device_code}</span>
                  <DeviceStatusBadge status={d.status} />
                </div>
                <div className="text-sm font-medium">{d.label}</div>
                <div className="text-xs text-muted-foreground">{d.hardware_profile}</div>
                <div className="flex items-center justify-between border-t border-border pt-2 font-mono text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Battery className="h-3.5 w-3.5 text-emerald-600" />{d.battery_pct}%</span>
                  <span className="inline-flex items-center gap-1"><Signal className="h-3.5 w-3.5 text-primary" />{d.rssi_dbm != null ? `${d.rssi_dbm} dBm` : "—"}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Message history ({iot?.message_logs.length ?? 0})</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Channel</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Delay</th>
                  <th className="py-2 pr-3">Signal (sim)</th>
                  <th className="py-2">Attempt</th>
                </tr>
              </thead>
              <tbody>
                {(iot?.message_logs || []).slice(0, 20).map((m) => (
                  <tr key={m.id} className="border-b border-border/60">
                    <td className="py-2 pr-3 text-xs text-muted-foreground">{formatDateTime(m.created_at)}</td>
                    <td className="max-w-[220px] truncate py-2 pr-3">{m.channel}</td>
                    <td className="py-2 pr-3">
                      <Badge variant={m.delivery_status === "failed" ? "rose" : "emerald"}>
                        {m.delivery_status === "failed" ? "Failed" : "Delivered"}
                      </Badge>
                    </td>
                    <td className="py-2 pr-3 font-mono text-xs">{m.latency_ms != null ? `${m.latency_ms} ms` : "—"}</td>
                    <td className="py-2 pr-3 font-mono text-xs text-muted-foreground">
                      {m.rssi_dbm != null ? `${m.rssi_dbm} dBm / ${m.snr_db} dB` : "No signal"}
                    </td>
                    <td className="py-2 font-mono text-xs">#{m.attempt_number}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {hwSpec && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Future hardware integration guide</CardTitle>
                <Badge variant="amber">Disabled in software demo</Badge>
              </div>
              <CardDescription>{hwSpec.compliance_note}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="space-y-3 text-sm">
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {hwSpec.recommended_hardware_stack.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
                <div className="rounded-lg border border-border bg-muted/30 p-3 font-mono text-xs">
                  <div>{hwSpec.endpoint}</div>
                  <div className="text-muted-foreground">{hwSpec.required_header}</div>
                </div>
              </div>
              <pre className="overflow-x-auto rounded-lg border border-border bg-muted/40 p-3 font-mono text-xs text-foreground">
                {JSON.stringify(hwSpec.sample_payload, null, 2)}
              </pre>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
