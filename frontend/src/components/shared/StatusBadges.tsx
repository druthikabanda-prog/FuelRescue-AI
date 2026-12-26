import { AlertTriangle, CheckCircle2, Clock, Radio, ShieldAlert, XCircle, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn, STATUS_LABELS } from "@/lib/utils";
import type { CommScenario, DeviceStatus, Priority, RequestStatus } from "@/types";

export function StatusBadge({ status }: { status: RequestStatus }) {
  switch (status) {
    case "submitted":
      return <Badge variant="slate"><Clock className="h-3 w-3" /> {STATUS_LABELS[status]}</Badge>;
    case "queued_offline":
      return <Badge variant="amber"><Clock className="h-3 w-3" /> {STATUS_LABELS[status]}</Badge>;
    case "delivery_failed":
      return <Badge variant="rose"><XCircle className="h-3 w-3" /> {STATUS_LABELS[status]}</Badge>;
    case "delivered":
      return <Badge variant="default"><Radio className="h-3 w-3" /> {STATUS_LABELS[status]}</Badge>;
    case "acknowledged":
      return <Badge variant="purple"><CheckCircle2 className="h-3 w-3" /> {STATUS_LABELS[status]}</Badge>;
    case "accepted":
      return <Badge variant="orange"><CheckCircle2 className="h-3 w-3" /> {STATUS_LABELS[status]}</Badge>;
    case "in_progress":
      return <Badge variant="orange"><Loader2 className="h-3 w-3 animate-spin" /> {STATUS_LABELS[status]}</Badge>;
    case "completed":
      return <Badge variant="emerald"><CheckCircle2 className="h-3 w-3" /> {STATUS_LABELS[status]}</Badge>;
    case "cancelled":
    case "declined":
      return <Badge variant="slate"><XCircle className="h-3 w-3" /> {STATUS_LABELS[status]}</Badge>;
  }
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  switch (priority) {
    case "critical":
      return <Badge variant="rose"><ShieldAlert className="h-3 w-3" /> CRITICAL</Badge>;
    case "high":
      return <Badge variant="orange"><AlertTriangle className="h-3 w-3" /> HIGH</Badge>;
    case "medium":
      return <Badge variant="amber">MEDIUM</Badge>;
    case "low":
      return <Badge variant="slate">LOW</Badge>;
  }
}

export function DeviceStatusBadge({ status }: { status: DeviceStatus }) {
  if (status === "online") {
    return (
      <Badge variant="emerald">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
        Online (Sim)
      </Badge>
    );
  }
  if (status === "degraded") {
    return (
      <Badge variant="amber">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        Degraded (Sim)
      </Badge>
    );
  }
  return (
    <Badge variant="rose">
      <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
      Offline (Sim)
    </Badge>
  );
}

export function CommStatusPill({ scenario }: { scenario: CommScenario }) {
  const cfg = {
    internet_available: {
      dot: "bg-emerald-400",
      text: "Internet HTTPS (Sim)",
      cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
    },
    gateway_reachable: {
      dot: "bg-cyan-400 animate-pulse",
      text: "LoRa Relay → Gateway (Sim)",
      cls: "border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300",
    },
    no_gateway: {
      dot: "bg-rose-400",
      text: "Offline — No Gateway",
      cls: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300",
    },
  }[scenario];

  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium", cfg.cls)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} />
      {cfg.text}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="h-5 w-5" />
      </div>
      <h4 className="text-sm font-semibold text-foreground">{title}</h4>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LogoMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dim = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  return (
    <div className={cn("relative flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-cyan-600 text-slate-950 shadow-cyan", dim)}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2L4 7v6c0 5 3.4 9 8 9s8-4 8-9V7l-8-5z" />
        <path d="M9.5 13.5L12 8.5l2.5 5" />
        <path d="M10.5 12h3" />
      </svg>
      <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-orange-500" />
    </div>
  );
}
