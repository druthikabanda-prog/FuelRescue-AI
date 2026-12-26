import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-cyan-500/30 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300",
        orange: "border-orange-500/30 bg-orange-500/15 text-orange-600 dark:text-orange-300",
        emerald: "border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
        rose: "border-rose-500/30 bg-rose-500/15 text-rose-600 dark:text-rose-300",
        amber: "border-amber-500/30 bg-amber-500/15 text-amber-600 dark:text-amber-300",
        purple: "border-violet-500/30 bg-violet-500/15 text-violet-600 dark:text-violet-300",
        slate: "border-border bg-muted text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
