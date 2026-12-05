import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value: string | Date, withTime = false) {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}

/** Band used for color: strong / mid / weak. Works for 0-100 scores. */
export function scoreBand(score: number | null | undefined): "strong" | "mid" | "weak" | "none" {
  if (score == null) return "none";
  if (score >= 75) return "strong";
  if (score >= 50) return "mid";
  return "weak";
}

export const bandText = {
  strong: "text-strong",
  mid: "text-mid",
  weak: "text-weak",
  none: "text-muted",
} as const;

export const bandBg = {
  strong: "bg-strong",
  mid: "bg-mid",
  weak: "bg-weak",
  none: "bg-line",
} as const;

export function titleCase(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}
