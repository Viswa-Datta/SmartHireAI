import type { ReactNode } from "react";
import { bandBg, bandText, cn, scoreBand } from "@/lib/utils";

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("rounded-panel border border-line bg-surface", className)}>{children}</section>;
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-6 mb-8 border-b border-line">
      <div className="max-w-2xl">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.015em]">{title}</h1>
        {description && <p className="mt-1.5 text-muted">{description}</p>}
      </div>
      {actions && <div className="flex gap-2 shrink-0">{actions}</div>}
    </header>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-control bg-line/70", className)} />;
}

export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-64 mb-3" />
      <Skeleton className="h-4 w-96 mb-10" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64 mt-6" />
    </div>
  );
}

/** Score shown as a number with a thin meter underneath. `max` defaults to 100. */
export function ScoreMeter({
  score,
  max = 100,
  label,
  size = "md",
}: {
  score: number | null | undefined;
  max?: number;
  label?: string;
  size?: "md" | "lg";
}) {
  const pct = score == null ? 0 : Math.round((score / max) * 100);
  const band = scoreBand(score == null ? null : pct);
  return (
    <div>
      {label && <div className="text-sm text-muted mb-1">{label}</div>}
      <div className="flex items-baseline gap-1">
        <span className={cn("font-semibold tabular-nums", size === "lg" ? "text-4xl" : "text-xl", bandText[band])}>
          {score ?? "—"}
        </span>
        <span className="text-sm text-muted">/ {max}</span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-line overflow-hidden">
        <div className={cn("h-full rounded-full", bandBg[band])} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Tag({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "accent" | "weak" | "marker" }) {
  const tones = {
    neutral: "bg-ink/5 text-ink-soft",
    accent: "bg-accent-soft text-accent-hover",
    weak: "bg-weak-soft text-weak",
    marker: "bg-marker-soft text-ink",
  };
  return <span className={cn("inline-flex items-center rounded px-2 py-0.5 text-xs font-medium", tones[tone])}>{children}</span>;
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="rounded-panel border border-dashed border-line-strong px-6 py-12 text-center">
      <h3 className="font-medium">{title}</h3>
      <p className="mt-1 text-sm text-muted max-w-sm mx-auto">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
