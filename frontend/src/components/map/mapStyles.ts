import type { SeverityLabel } from "@/types/complaint";

export const SEVERITY_STYLES: Record<
  SeverityLabel,
  { color: string; fillColor: string; radius: number; weight: number; label: string }
> = {
  Critical: {
    color: "#991B1B",
    fillColor: "#DC2626",
    radius: 13,
    weight: 3,
    label: "Critical (Immediate Hazard)",
  },
  High: {
    color: "#9A3412",
    fillColor: "#EA580C",
    radius: 11,
    weight: 2.5,
    label: "High Priority",
  },
  Medium: {
    color: "#1E40AF",
    fillColor: "#2563EB",
    radius: 9,
    weight: 2,
    label: "Medium Priority",
  },
  Low: {
    color: "#334155",
    fillColor: "#64748B",
    radius: 7,
    weight: 1.5,
    label: "Low Priority",
  },
};

export function getSeverityStyle(severity: string) {
  return SEVERITY_STYLES[(severity as SeverityLabel) || "Medium"] ?? SEVERITY_STYLES.Medium;
}

export function getDirectionsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${latitude},${longitude}`
  )}`;
}
