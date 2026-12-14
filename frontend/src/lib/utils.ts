import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const CATEGORY_LABELS: Record<string, string> = {
  pothole_road_damage: "Pothole / Road Damage",
  garbage_waste_overflow: "Garbage / Waste Overflow",
  broken_streetlight: "Broken Streetlight",
  water_leakage: "Water Leakage",
  drainage_sewage: "Drainage / Sewage",
  damaged_footpath: "Damaged Footpath",
  traffic_signal_damage: "Traffic Signal Damage",
  public_property_damage: "Public Property Damage",
  other_civic_issues: "Other Civic Issues",
};

export const ALL_CATEGORIES = Object.keys(CATEGORY_LABELS);

export function formatCategory(category: string): string {
  if (CATEGORY_LABELS[category]) return CATEGORY_LABELS[category];
  return category
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatStatus(status: string): string {
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatDate(isoString: string): string {
  try {
    return new Date(isoString).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return isoString;
  }
}

export function formatDateTime(isoString: string): string {
  try {
    return new Date(isoString).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return isoString;
  }
}
