import { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Cpu,
  Radio,
  Server,
  Smartphone,
  Truck,
  WifiOff,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { CommScenario } from "@/types";

interface ArchNode {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  role: string;
  hardwareFuture: string;
  currentPrototype: string;
  failureImpact: string;
  latencyHint: string;
}

const ARCH_NODES: ArchNode[] = [
  {
    id: "traveller",
    title: "Traveller Device",
    subtitle: "SOS + GPS Beacon",
    icon: Smartphone,
    role: "Captures stranded vehicle details, category, and location coordinates, then initiates a simulated SOS packet.",
    hardwareFuture: "ESP32-WROOM / Heltec LoRa 32 V3 + NEO-6M GPS + tactile SOS button + Li-Ion battery.",
    currentPrototype: "Responsive Traveller Portal with interactive Leaflet map pin & simulated GPS.",
    failureImpact: "If device battery dies or GPS fix fails, packet cannot be generated or lacks coordinates.",
    latencyHint: "0 ms (Local capture)",
  },
  {
    id: "relay",
    title: "Compatible Radio Relay",
    subtitle: "LoRa 433 / 865 MHz Hop",
    icon: Radio,
    role: "Optional off-grid wireless hop used when cellular internet is unavailable to forward compact SOS frames.",
    hardwareFuture: "SX1278 (433 MHz) / SX1262 (865–867 MHz ISM band) LoRa transceiver module (supervised tests only).",
    currentPrototype: "Software-simulated relay path with synthetic RSSI, SNR, and hop delay calculations.",
    failureImpact: "Out-of-range terrain, interference, or offline nodes prevent packets from reaching a gateway.",
    latencyHint: "450–1,400 ms (Simulated hop)",
  },
  {
    id: "gateway",
    title: "Connected Gateway",
    subtitle: "Backhaul Bridge",
    icon: Cpu,
    role: "Receives compatible LoRa frames and bridges them over 4G LTE/Fiber backhaul into the HTTPS backend API.",
    hardwareFuture: "Fixed/solar-powered LoRa concentrator or ESP32 gateway with 4G LTE / Wi-Fi failover.",
    currentPrototype: "4 virtual NH-163 corridor gateways (GW-BHG-01, GW-BIB-02, GW-ALR-03, GW-YDG-04).",
    failureImpact: "If all gateways within range are offline, requests stay honestly marked Delivery Failed / Queued.",
    latencyHint: "300–850 ms (Backhaul)",
  },
  {
    id: "backend",
    title: "Backend Platform",
    subtitle: "FastAPI + Rule AI + DB",
    icon: Server,
    role: "Validates payloads, stores state in PostgreSQL/Supabase, runs Rule-Based AI triage, and enforces RBAC & audit trails.",
    hardwareFuture: "Authenticated POST /api/hardware/ingest endpoint guarded by API key & rate limits.",
    currentPrototype: "Live FastAPI server + SQLite/Supabase schema + transparent Rule-Based Classifier v1.0.",
    failureImpact: "Backend downtime holds incoming gateway frames in retry queue until service recovers.",
    latencyHint: "90–280 ms (API + DB)",
  },
  {
    id: "provider",
    title: "Provider Dashboard",
    subtitle: "Human-in-the-Loop",
    icon: Truck,
    role: "Displays delivered requests on an interactive map with AI-suggested priority, letting operators acknowledge, accept, or decline.",
    hardwareFuture: "Same web dashboard accessible on tablets/phones with optional push/SMS alerts.",
    currentPrototype: "Simulated NH-163 demo providers with status controls, road routes, and Recharts analytics.",
    failureImpact: "Delayed acknowledgement keeps request visibly in 'Delivered' state until human accepts.",
    latencyHint: "Human review (minutes)",
  },
  {
    id: "update",
    title: "Request Status Update",
    subtitle: "Honest ACK Loop",
    icon: BellRing,
    role: "Sends verified status changes (Acknowledged → Accepted → Completed) back to the traveller with timestamps.",
    hardwareFuture: "Downlink ACK via cellular push or LoRa beacon LED/buzzer acknowledgement.",
    currentPrototype: "Live tracking timeline, notification feed, and honest failure banners.",
    failureImpact: "A request is NEVER displayed as delivered or acknowledged when uplink communication failed.",
    latencyHint: "Real-time / polling",
  },
];

export function InteractiveArchitecture({
  defaultScenario = "gateway_reachable",
}: {
  defaultScenario?: CommScenario;
}) {
  const [selectedId, setSelectedId] = useState<string>("relay");
  const [scenario, setScenario] = useState<CommScenario>(defaultScenario);

  const selected = ARCH_NODES.find((n) => n.id === selectedId) || ARCH_NODES[0];
  const isNodeBlocked = (id: string) =>
    scenario === "no_gateway" && ["gateway", "backend", "provider", "update"].includes(id);
  const isNodeBypassed = (id: string) =>
    scenario === "internet_available" && (id === "relay" || id === "gateway");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-muted-foreground">Simulate Flow:</span>
          {([
            ["internet_available", "Internet Available"],
            ["gateway_reachable", "LoRa Gateway Relay"],
            ["no_gateway", "Failure (No Gateway)"],
          ] as [CommScenario, string][]).map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              variant={scenario === key ? (key === "no_gateway" ? "destructive" : "default") : "outline"}
              onClick={() => setScenario(key)}
            >
              {label}
            </Button>
          ))}
        </div>
        <Badge variant="amber">Conceptual & Simulated Flow</Badge>
      </div>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-6">
        {ARCH_NODES.map((node, idx) => {
          const Icon = node.icon;
          const blocked = isNodeBlocked(node.id);
          const bypassed = isNodeBypassed(node.id);
          const isSelected = selectedId === node.id;

          return (
            <div key={node.id} className="relative flex items-stretch">
              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => setSelectedId(node.id)}
                className={cn(
                  "flex w-full flex-col items-start rounded-xl border p-3.5 text-left transition-all",
                  isSelected
                    ? "border-cyan-400 bg-cyan-500/10 shadow-cyan"
                    : blocked
                      ? "border-rose-500/35 bg-rose-500/5 opacity-75"
                      : bypassed
                        ? "border-dashed border-border bg-muted/20 opacity-60"
                        : "border-border bg-card hover:border-cyan-500/40"
                )}
              >
                <div className="mb-2 flex w-full items-center justify-between">
                  <div
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-lg",
                      blocked
                        ? "bg-rose-500/15 text-rose-400"
                        : bypassed
                          ? "bg-muted text-muted-foreground"
                          : "bg-cyan-500/15 text-cyan-400"
                    )}
                  >
                    {blocked ? <WifiOff className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground">0{idx + 1}</span>
                </div>
                <div className="text-xs font-semibold leading-snug">{node.title}</div>
                <div className="mt-0.5 text-[10px] text-muted-foreground">{node.subtitle}</div>
                <div className="mt-2.5 flex items-center gap-1 text-[10px] font-semibold">
                  {blocked ? (
                    <span className="text-rose-400">Unreachable</span>
                  ) : bypassed ? (
                    <span className="text-muted-foreground">Bypassed (HTTPS)</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <CheckCircle2 className="h-3 w-3" /> Active
                    </span>
                  )}
                </div>
              </motion.button>

              {idx < ARCH_NODES.length - 1 && (
                <div className="hidden items-center justify-center px-1 lg:flex">
                  <motion.div
                    animate={
                      scenario === "no_gateway" && idx >= 1
                        ? { opacity: 0.35 }
                        : { x: [0, 3, 0], opacity: [0.55, 1, 0.55] }
                    }
                    transition={{ repeat: Infinity, duration: 1.6, delay: idx * 0.2 }}
                  >
                    <ArrowRight
                      className={cn(
                        "h-4 w-4",
                        scenario === "no_gateway" && idx >= 1 ? "text-rose-500" : "text-cyan-400"
                      )}
                    />
                  </motion.div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {scenario === "no_gateway" && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <div>
            <strong>Honest Communication Failure State:</strong> No cellular internet and no reachable gateway.
            The request remains queued locally on the traveller device as <strong>Delivery Failed</strong> — it is never falsely shown as delivered to providers.
          </div>
        </div>
      )}

      <Card className="border-cyan-500/25 bg-card/80">
        <CardContent className="grid gap-4 p-4 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <Badge variant="default">Selected Component</Badge>
              <span className="font-mono text-[11px] text-muted-foreground">{selected.latencyHint}</span>
            </div>
            <h4 className="mt-1.5 text-base font-bold">{selected.title}</h4>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{selected.role}</p>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
              Current Software Prototype
            </div>
            <p className="mt-1 text-xs text-foreground/90">{selected.currentPrototype}</p>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-orange-400">
              Future Hardware / Failure Mode
            </div>
            <p className="mt-1 text-xs text-foreground/90">{selected.hardwareFuture}</p>
            <p className="mt-1.5 text-[11px] text-rose-400/90">Risk: {selected.failureImpact}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
