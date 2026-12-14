import React from "react";
import { cn, formatStatus } from "@/lib/utils";

type Variant = "default" | "navy" | "blue" | "green" | "amber" | "red" | "slate";

const styles: Record<Variant, string> = {
  default: "bg-slate-100 text-slate-700 border-slate-200",
  navy: "bg-civic-navy text-white border-civic-navy",
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  green: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-rose-50 text-rose-700 border-rose-200",
  slate: "bg-slate-50 text-slate-600 border-slate-200",
};

export function Badge({
  children,
  variant = "default",
  className,
}: {
  children: React.ReactNode;
  variant?: Variant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const variantMap: Record<string, Variant> = {
    submitted: "slate",
    acknowledged: "blue",
    in_progress: "amber",
    resolved: "green",
    rejected: "red",
  };
  return <Badge variant={variantMap[status] ?? "default"}>{formatStatus(status)}</Badge>;
}

export function UrgencyBadge({ urgency }: { urgency: string }) {
  const normalized = urgency.toLowerCase();
  const variantMap: Record<string, Variant> = {
    low: "slate",
    medium: "blue",
    high: "amber",
    critical: "red",
  };
  return (
    <Badge variant={variantMap[normalized] ?? "default"}>
      {normalized.charAt(0).toUpperCase() + normalized.slice(1)}
    </Badge>
  );
}
