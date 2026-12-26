import { useState } from "react";
import { CheckCircle2, ChevronDown, Clock, Navigation, Radio, ShieldCheck, XCircle, AlertCircle } from "lucide-react";
import { cn, formatDateTime, STATUS_LABELS } from "@/lib/utils";
import type { AssistanceRequest, StatusHistoryItem } from "@/types";

interface RequestTimelineProps {
  request: AssistanceRequest;
  history?: StatusHistoryItem[];
}

export function RequestTimeline({ request, history = [] }: RequestTimelineProps) {
  const [showLog, setShowLog] = useState(false);
  const isFailed = request.status === "delivery_failed" || request.status === "queued_offline";
  const isCancelled = request.status === "cancelled";
  const isDeclined = request.status === "declined";

  const order = ["submitted", "delivered", "acknowledged", "accepted", "in_progress", "completed"];
  const currentIdx = order.indexOf(request.status);

  const stages = [
    {
      key: "submitted",
      label: "Sent",
      sub: formatDateTime(request.submitted_at),
      icon: Clock,
      done: true,
      failed: false,
    },
    {
      key: "delivered",
      label: isFailed ? "Not delivered" : "Received",
      sub: isFailed
        ? "Waiting to retry"
        : request.delivered_at
          ? formatDateTime(request.delivered_at)
          : "Pending",
      icon: isFailed ? AlertCircle : Radio,
      done: !isFailed && Boolean(request.delivered_at),
      failed: isFailed,
    },
    {
      key: "acknowledged",
      label: "Seen",
      sub: request.acknowledged_at ? formatDateTime(request.acknowledged_at) : "Waiting",
      icon: ShieldCheck,
      done: !isFailed && (Boolean(request.acknowledged_at) || currentIdx >= 2),
      failed: false,
    },
    {
      key: "accepted",
      label: request.status === "in_progress" ? "On the way" : "Accepted",
      sub: request.accepted_at ? formatDateTime(request.accepted_at) : "Waiting",
      icon: Navigation,
      done: !isFailed && (Boolean(request.accepted_at) || currentIdx >= 3),
      failed: false,
    },
    {
      key: "completed",
      label: isCancelled ? "Cancelled" : isDeclined ? "Declined" : "Completed",
      sub: request.completed_at
        ? formatDateTime(request.completed_at)
        : isCancelled || isDeclined
          ? "Closed"
          : "Pending",
      icon: isCancelled || isDeclined ? XCircle : CheckCircle2,
      done: request.status === "completed",
      failed: isCancelled || isDeclined,
    },
  ];

  return (
    <div className="space-y-3">
      {/* Clean horizontal stepper */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {stages.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.key}
              className={cn(
                "rounded-lg border p-2.5",
                s.failed
                  ? "border-rose-500/40 bg-rose-500/10"
                  : s.done
                    ? "border-cyan-500/35 bg-cyan-500/10"
                    : "border-border bg-muted/30 opacity-70"
              )}
            >
              <div className="flex items-center gap-1.5">
                <Icon
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    s.failed
                      ? "text-rose-400"
                      : s.done
                        ? "text-cyan-400"
                        : "text-muted-foreground"
                  )}
                />
                <span className="truncate text-xs font-semibold text-foreground">{s.label}</span>
              </div>
              <p className="mt-1 truncate text-[11px] text-muted-foreground">{s.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Collapsible activity history for beginner-friendliness */}
      {history.length > 0 && (
        <div className="rounded-lg border border-border bg-muted/20">
          <button
            type="button"
            onClick={() => setShowLog((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <span>Activity log ({history.length} updates)</span>
            <ChevronDown className={cn("h-4 w-4 transition-transform", showLog && "rotate-180")} />
          </button>
          {showLog && (
            <div className="max-h-48 space-y-2 overflow-y-auto border-t border-border px-3 py-2.5">
              {history.map((h) => (
                <div key={h.id} className="flex items-start justify-between gap-3 border-b border-border/60 pb-2 text-xs last:border-0 last:pb-0">
                  <div>
                    <span className="font-medium text-foreground">
                      {STATUS_LABELS[h.to_status] || h.to_status}
                    </span>
                    <span className="mx-1.5 text-muted-foreground">·</span>
                    <span className="text-muted-foreground">{h.actor_name}</span>
                    {h.note && <p className="mt-0.5 text-[11px] text-muted-foreground">{h.note}</p>}
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {formatDateTime(h.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
