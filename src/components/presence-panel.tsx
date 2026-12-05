"use client";

import type { RefObject } from "react";
import { PROCTOR_LABELS } from "@/hooks/use-proctoring";
import type { ProctorKind } from "@/lib/types";
import { cn } from "@/lib/utils";

const faceText = {
  off: "",
  loading: "Starting camera…",
  ok: "One face in view",
  none: "No face in view",
  multiple: "More than one face in view",
  error: "Camera check unavailable",
};

export function PresencePanel({
  videoRef,
  face,
  counts,
  total,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  face: keyof typeof faceText;
  counts: Partial<Record<ProctorKind, number>>;
  total: number;
}) {
  const bad = face === "none" || face === "multiple";
  return (
    <div className="rounded-panel border border-line bg-surface overflow-hidden">
      <div className="relative aspect-[4/3] bg-ink">
        <video ref={videoRef} muted playsInline className="absolute inset-0 size-full object-cover -scale-x-100" />
        <span
          className={cn(
            "absolute left-2 bottom-2 rounded px-2 py-0.5 text-xs font-medium",
            bad ? "bg-weak text-white" : "bg-white/90 text-ink",
          )}
          role="status"
        >
          {faceText[face]}
        </span>
      </div>
      <div className="px-4 py-3 text-sm">
        <div className="flex justify-between">
          <span className="text-muted">Presence flags</span>
          <span className={cn("font-medium tabular-nums", total > 0 ? "text-weak" : "text-strong")}>{total}</span>
        </div>
        {total > 0 && (
          <ul className="mt-2 flex flex-col gap-1 text-xs text-muted">
            {(Object.entries(counts) as [ProctorKind, number][]).map(([k, n]) => (
              <li key={k} className="flex justify-between">
                <span>{PROCTOR_LABELS[k]}</span>
                <span className="tabular-nums">{n}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-muted">Video is checked on your device and never recorded.</p>
      </div>
    </div>
  );
}
