import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { AssistanceCategory, CommScenario, RequestStatus, VehicleType } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  return `${Math.floor(diffHr / 24)} d ago`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const CATEGORY_META: Record<
  AssistanceCategory,
  { label: string; short: string; color: string }
> = {
  fuel_delivery: { label: "Fuel delivery", short: "Fuel", color: "#D97706" },
  flat_tyre: { label: "Flat tyre / puncture", short: "Flat tyre", color: "#B45309" },
  battery_jump: { label: "Dead battery / EV assist", short: "Battery", color: "#1968CE" },
  engine_issue: { label: "Engine or mechanical issue", short: "Engine", color: "#475569" },
  towing: { label: "Towing / recovery", short: "Towing", color: "#0F2744" },
  lockout: { label: "Keys locked inside", short: "Lockout", color: "#0369A1" },
  medical_escalate: { label: "Safety or injury concern", short: "Safety", color: "#DC2626" },
  other: { label: "Other roadside help", short: "Other", color: "#64748B" },
};

export const VEHICLE_LABELS: Record<VehicleType, string> = {
  two_wheeler: "Bike / Scooter",
  hatchback: "Hatchback car",
  sedan: "Sedan car",
  suv: "SUV / MUV",
  ev_car: "Electric car (EV)",
  commercial_van: "Van",
  truck: "Truck / Cargo",
};

export const SCENARIO_META: Record<
  CommScenario,
  { label: string; short: string; description: string; expectedOutcome: string; badgeClass: string }
> = {
  internet_available: {
    label: "Internet available",
    short: "Normal connection",
    description: "Simulates a regular mobile internet connection sending your request directly.",
    expectedOutcome: "Request is received right away (simulated).",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-500/30",
  },
  gateway_reachable: {
    label: "No internet, relay nearby",
    short: "Backup radio link",
    description: "Simulates sending your request through a nearby roadside relay station.",
    expectedOutcome: "Request is received via the simulated relay station.",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-500/15 dark:text-blue-200 dark:border-blue-500/30",
  },
  no_gateway: {
    label: "No signal at all",
    short: "Offline test",
    description: "Simulates an area with no mobile internet and no relay station in range.",
    expectedOutcome: "Request stays marked 'Not delivered' until you retry.",
    badgeClass: "bg-red-50 text-red-800 border-red-200 dark:bg-red-500/15 dark:text-red-200 dark:border-red-500/30",
  },
};

export const STATUS_LABELS: Record<RequestStatus, string> = {
  submitted: "Sent",
  queued_offline: "Saved offline",
  delivery_failed: "Not delivered",
  delivered: "Received",
  acknowledged: "Seen by provider",
  accepted: "Accepted",
  in_progress: "On the way",
  completed: "Completed",
  cancelled: "Cancelled",
  declined: "Declined",
};
