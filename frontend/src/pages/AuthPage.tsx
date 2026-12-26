import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, LayoutDashboard, Radio, ShieldCheck, Truck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { LogoMark } from "@/components/shared/StatusBadges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import type { UserRole } from "@/types";

export function AuthPage() {
  const navigate = useNavigate();
  const { login, register, demoLogin, backendOnline } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"traveller" | "provider">("traveller");
  const [serviceName, setServiceName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const routeByRole = (r: UserRole) =>
    navigate(r === "admin" ? "/admin" : r === "provider" ? "/provider" : "/traveller");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user =
        mode === "login"
          ? await login(email, password)
          : await register({ email, password, full_name: fullName, role, service_name: serviceName || undefined });
      routeByRole(user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async (r: UserRole) => {
    setError(null);
    setBusy(true);
    try {
      const user = await demoLogin(r);
      routeByRole(user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start demo session. Ensure FastAPI backend is running.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background bg-tech-grid px-4 py-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Link>
          <Badge variant="orange">Simulated Auth & Demo Roles</Badge>
        </div>

        <div className="mb-8 flex items-center gap-3">
          <LogoMark size="lg" />
          <div>
            <h1 className="text-2xl font-bold">FuelRescue <span className="text-cyan-400">AI</span></h1>
            <p className="text-xs text-muted-foreground">VISION HUNTERS • Aurora Deemed to Be University, Bhongir</p>
          </div>
        </div>

        {!backendOnline && (
          <div className="mb-5 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              Backend API is currently unreachable. Start the FastAPI server at <code className="font-mono">http://127.0.0.1:8000</code> or configure <code className="font-mono">VITE_API_URL</code>.
            </div>
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{mode === "login" ? "Sign In" : "Create Demo Account"}</CardTitle>
              <CardDescription>
                {mode === "login"
                  ? "Use a demo account or your registered credentials."
                  : "Register a new simulated traveller or provider profile."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === "register" && (
                  <>
                    <div className="space-y-1">
                      <Label>Full Name</Label>
                      <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="e.g. Kiran Kumar" />
                    </div>
                    <div className="space-y-1">
                      <Label>Account Role</Label>
                      <Select value={role} onChange={(e) => setRole(e.target.value as "traveller" | "provider")}>
                        <option value="traveller">Traveller</option>
                        <option value="provider">Assistance Provider (Simulated)</option>
                      </Select>
                    </div>
                    {role === "provider" && (
                      <div className="space-y-1">
                        <Label>Service Unit Name</Label>
                        <Input value={serviceName} onChange={(e) => setServiceName(e.target.value)} placeholder="e.g. Highway Unit #4 (Sim)" />
                      </div>
                    )}
                  </>
                )}
                <div className="space-y-1">
                  <Label>Email</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="traveller.demo@fuelrescue.local" />
                </div>
                <div className="space-y-1">
                  <Label>Password</Label>
                  <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••••" />
                </div>
                {error && (
                  <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-2.5 text-xs text-rose-400">
                    {error}
                  </div>
                )}
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
                </Button>
              </form>
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "login" ? "register" : "login");
                  setError(null);
                }}
                className="mt-4 w-full text-center text-xs text-cyan-400 hover:underline"
              >
                {mode === "login" ? "Need a demo account? Register here" : "Already have an account? Sign in"}
              </button>
            </CardContent>
          </Card>

          <Card className="border-cyan-500/30">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>TRILIGHT Reviewer Demo Mode</CardTitle>
                <ShieldCheck className="h-4 w-4 text-cyan-400" />
              </div>
              <CardDescription>
                Instant JWT-authenticated access with pre-populated NH-163 synthetic data.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  role: "traveller" as UserRole,
                  title: "Traveller Demo",
                  email: "traveller.demo@fuelrescue.local",
                  desc: "Submit SOS requests, pick map pins, test 3 connectivity scenarios & track road routes.",
                  icon: Radio,
                  variant: "warning" as const,
                },
                {
                  role: "provider" as UserRole,
                  title: "Provider Demo",
                  email: "provider.demo@fuelrescue.local",
                  desc: "Acknowledge, accept/decline requests, review AI triage & view response analytics.",
                  icon: Truck,
                  variant: "default" as const,
                },
                {
                  role: "admin" as UserRole,
                  title: "Admin Demo",
                  email: "admin.demo@fuelrescue.local",
                  desc: "View DB-calculated KPIs, manage gateways, inspect logs & reset demo data.",
                  icon: LayoutDashboard,
                  variant: "outline" as const,
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.role} className="rounded-xl border border-border bg-muted/25 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-cyan-400" />
                        <span className="text-sm font-semibold">{card.title}</span>
                      </div>
                      <Button size="sm" variant={card.variant} onClick={() => handleDemo(card.role)} disabled={busy}>
                        Launch
                      </Button>
                    </div>
                    <p className="mt-1.5 text-[11px] text-muted-foreground">{card.desc}</p>
                    <p className="mt-1 font-mono text-[10px] text-muted-foreground">{card.email} • Demo@1234</p>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
