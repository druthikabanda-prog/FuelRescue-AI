import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  Cpu,
  LayoutDashboard,
  MapPin,
  Radio,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
  WifiOff,
} from "lucide-react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { InteractiveArchitecture } from "@/components/architecture/InteractiveArchitecture";
import { LogoMark } from "@/components/shared/StatusBadges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import type { UserRole } from "@/types";

const FAQS = [
  {
    q: "Does this prototype dispatch real emergency services or deliver actual fuel?",
    a: "No. FuelRescue AI is strictly a student software prototype built for the NIAT TRILIGHT Physical AI program. All assistance requests, providers, locations, and status updates are simulated with synthetic data.",
  },
  {
    q: "Does the web app itself create real LoRa radio connectivity?",
    a: "No. Browser software alone cannot establish LoRa RF links. All radio relays, RSSI/SNR values, and virtual gateways are simulated in software to demonstrate the workflow before future supervised ESP32 + GPS + LoRa hardware testing.",
  },
  {
    q: "How does the AI module classify requests?",
    a: "It uses a transparent Rule-Based Classifier v1.0 with keyword matching, urgency heuristics, and missing-information checks, paired with human-in-the-loop review. No trained machine learning model is claimed yet; the backend exposes a pluggable interface for future ML integration.",
  },
  {
    q: "What happens when a traveller has no internet AND no reachable gateway?",
    a: "The system enforces honest state reporting: the request remains strictly in 'Delivery Failed / Queued Offline' and is never shown as delivered or acknowledged to providers until a simulated retry succeeds.",
  },
  {
    q: "How can TRILIGHT reviewers explore the full system quickly?",
    a: "Click 'Launch Demo' or any of the one-click role cards (Traveller, Provider, Admin). You can create SOS requests across all three connectivity scenarios, toggle virtual gateways, inspect AI triage rules, and reset demo data anytime.",
  },
];

const TEAM = [
  { name: "Druthika", role: "System Architecture & Full-Stack Lead", initial: "D" },
  { name: "Sunwith", role: "Backend API, Database & Security", initial: "S" },
  { name: "Rahul", role: "IoT Simulation & Future LoRa Integration", initial: "R" },
  { name: "Karthik", role: "Frontend UI/UX & AI Rule Engine", initial: "K" },
];

export function LandingPage() {
  const navigate = useNavigate();
  const { demoLogin } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [loadingRole, setLoadingRole] = useState<UserRole | null>(null);

  const enterDemo = async (role: UserRole) => {
    setLoadingRole(role);
    try {
      await demoLogin(role);
      navigate(role === "admin" ? "/admin" : role === "provider" ? "/provider" : "/traveller");
    } catch {
      navigate("/auth?demo=1");
    } finally {
      setLoadingRole(null);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicNavbar />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border bg-tech-grid">
        <div className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-[120px]" />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7"
          >
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Badge variant="default">NIAT TRILIGHT Physical AI</Badge>
              <Badge variant="orange">Student Software Prototype</Badge>
            </div>
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Resilient roadside assistance when{" "}
              <span className="bg-gradient-to-r from-cyan-400 to-cyan-200 bg-clip-text text-transparent">
                cellular signal disappears.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              FuelRescue AI demonstrates an intelligent roadside assistance platform combining
              real road-following maps, rule-based AI request triage, and honest low-connectivity
              communication simulation—architected for future ESP32, GPS, and LoRa integration
              along corridors like NH-163 (Hyderabad–Bhongir–Warangal).
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button size="lg" variant="warning" onClick={() => enterDemo("traveller")} disabled={Boolean(loadingRole)}>
                {loadingRole === "traveller" ? "Launching..." : "Try Traveller Demo"}
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" onClick={() => enterDemo("provider")} disabled={Boolean(loadingRole)}>
                Provider Console
              </Button>
              <Button size="lg" variant="outline" onClick={() => enterDemo("admin")} disabled={Boolean(loadingRole)}>
                Admin Control
              </Button>
            </div>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-cyan-400" /> Honest failure states</span>
              <span className="inline-flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5 text-orange-400" /> Rule-Based AI Triage</span>
              <span className="inline-flex items-center gap-1.5"><Radio className="h-3.5 w-3.5 text-emerald-400" /> Live Road Route Simulation</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <Card className="border-cyan-500/25 bg-card/90 shadow-cyan backdrop-blur">
              <CardContent className="space-y-4 p-5">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <div className="text-xs font-semibold text-cyan-400">CORRIDOR SIMULATION SNAPSHOT</div>
                    <div className="text-sm font-bold">NH-163 • Bhongir Sector</div>
                  </div>
                  <Badge variant="emerald">Demo Ready</Badge>
                </div>

                {[
                  {
                    title: "Scenario 1: Internet Available",
                    sub: "Cellular HTTPS → Delivered in ~100–290 ms (Sim)",
                    status: "Delivered",
                    cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
                    icon: ShieldCheck,
                  },
                  {
                    title: "Scenario 2: Gateway Reachable",
                    sub: "LoRa Relay → GW-BHG-01 → Delivered (Sim)",
                    status: "Relayed",
                    cls: "border-cyan-500/30 bg-cyan-500/10 text-cyan-400",
                    icon: Radio,
                  },
                  {
                    title: "Scenario 3: No Gateway Reachable",
                    sub: "Queued locally — NEVER falsely marked delivered",
                    status: "Failed",
                    cls: "border-rose-500/30 bg-rose-500/10 text-rose-400",
                    icon: WifiOff,
                  },
                ].map((row) => {
                  const Icon = row.icon;
                  return (
                    <div key={row.title} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/25 p-3">
                      <div className="flex items-start gap-2.5">
                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                        <div>
                          <div className="text-xs font-semibold">{row.title}</div>
                          <div className="text-[11px] text-muted-foreground">{row.sub}</div>
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${row.cls}`}>
                        {row.status}
                      </span>
                    </div>
                  );
                })}

                <div className="rounded-lg border border-orange-500/25 bg-orange-500/10 px-3 py-2 text-[11px] text-orange-300">
                  <strong>Note:</strong> Synthetic demo data anchored near Aurora Deemed to Be University, Bhongir. Zero real dispatch.
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* Overview */}
      <section id="overview" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <Badge variant="default">The Problem & Solution</Badge>
          <h2 className="mt-3 text-3xl font-bold tracking-tight">Built for low-connectivity highway breakdowns</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Rural and semi-urban highway stretches often experience weak cellular coverage. Standard apps silently spin or fail. FuelRescue AI separates request submission, actual delivery, human acknowledgement, and road-following dispatch tracking—making every state transparent.
          </p>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: MapPin,
              title: "Interactive Road Map & Tracking",
              body: "Pin simulated GPS coordinates on OpenStreetMap with real OSRM road-following routes and smooth animated vehicle movement.",
            },
            {
              icon: Sparkles,
              title: "Transparent Rule-Based AI",
              body: "Classifies breakdowns, flags missing details (like fuel type), suggests priority, and generates operator summaries—explicitly human-reviewed.",
            },
            {
              icon: Cpu,
              title: "Hardware-Ready IoT Architecture",
              body: "Simulates ESP32 + GPS + LoRa relays and includes a documented, API-key-guarded ingestion endpoint for future supervised lab tests.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="transition-colors hover:border-cyan-500/40">
                <CardContent className="p-6">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{item.body}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Portal Access */}
      <section id="workflow" className="border-y border-border bg-muted/20">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <Badge variant="orange">Interactive Portals</Badge>
              <h2 className="mt-2 text-3xl font-bold tracking-tight">One-click access for TRILIGHT reviewers</h2>
            </div>
            <Link to="/iot-simulation">
              <Button variant="outline">Open IoT & LoRa Simulation Lab <ArrowRight className="h-4 w-4" /></Button>
            </Link>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                role: "traveller" as UserRole,
                title: "Traveller Portal",
                icon: Radio,
                points: ["Mobile-friendly SOS form", "3 connectivity scenario tests", "Road-following route & vehicle sim", "Cancel & retry failed packets"],
              },
              {
                role: "provider" as UserRole,
                title: "Assistance Provider Dashboard",
                icon: Truck,
                points: ["Incoming delivered requests map", "Rule-based AI triage & override", "Accept, decline & complete workflow", "Response analytics & search"],
              },
              {
                role: "admin" as UserRole,
                title: "Admin Control Panel",
                icon: LayoutDashboard,
                points: ["Live DB-derived KPIs & charts", "Gateway & device management", "Comm failure statistics & logs", "One-click Reset Demo Data"],
              },
            ].map((portal) => {
              const Icon = portal.icon;
              return (
                <Card key={portal.role} className="flex flex-col justify-between">
                  <CardContent className="p-6">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-lg font-bold">{portal.title}</h3>
                    <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
                      {portal.points.map((pt) => (
                        <li key={pt} className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                          {pt}
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="mt-6 w-full"
                      variant={portal.role === "traveller" ? "warning" : "default"}
                      onClick={() => enterDemo(portal.role)}
                      disabled={Boolean(loadingRole)}
                    >
                      {loadingRole === portal.role ? "Signing in..." : `Enter ${portal.title.split(" ")[0]} Demo`}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Architecture */}
      <section id="architecture" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <Badge variant="default">Interactive System Architecture</Badge>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">End-to-end flow & failure transparency</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Click any node to inspect its role in today&apos;s software prototype versus future supervised ESP32 + LoRa hardware testing.
            </p>
          </div>
          <Link to="/architecture">
            <Button variant="outline">Full Architecture Specs</Button>
          </Link>
        </div>
        <InteractiveArchitecture />
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-border bg-muted/15">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <div className="mb-8 text-center">
            <Badge variant="default">FAQ</Badge>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">Common questions</h2>
          </div>
          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="overflow-hidden rounded-xl border border-border bg-card">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div className="border-t border-border px-5 py-3.5 text-xs leading-relaxed text-muted-foreground">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Team */}
      <section id="team" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge variant="orange"><Users className="h-3 w-3" /> TEAM VISION HUNTERS</Badge>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">Aurora Deemed to Be University, Bhongir</h2>
            <p className="mt-1 text-sm text-muted-foreground">NIAT TRILIGHT Physical AI Project Team</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TEAM.map((m) => (
            <Card key={m.name}>
              <CardContent className="flex items-center gap-3.5 p-5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/20 to-orange-500/20 text-base font-bold text-cyan-400">
                  {m.initial}
                </div>
                <div>
                  <div className="text-sm font-bold">{m.name}</div>
                  <div className="text-[11px] text-muted-foreground">{m.role}</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card/60">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-center text-xs text-muted-foreground sm:flex-row sm:px-6 sm:text-left">
          <div className="flex items-center gap-2.5">
            <LogoMark size="sm" />
            <div>
              <div className="font-semibold text-foreground">FuelRescue AI — Student Prototype</div>
              <div>VISION HUNTERS • Aurora Deemed to Be University, Bhongir</div>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-4">
            <Link to="/auth" className="hover:text-foreground">Sign In</Link>
            <Link to="/iot-simulation" className="hover:text-foreground">IoT Lab</Link>
            <Link to="/architecture" className="hover:text-foreground">Architecture</Link>
          </div>
          <div className="max-w-xs text-[11px]">
            Simulated demonstration only. Does not dispatch real emergency services or handle fuel transactions.
          </div>
        </div>
      </footer>
    </div>
  );
}
