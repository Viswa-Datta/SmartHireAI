"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { postJson } from "@/lib/fetcher";

export function RegradeButton({ interviewId, variant = "primary" }: { interviewId: string; variant?: "primary" | "ghost" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function regrade() {
    setBusy(true);
    try {
      await postJson(`/api/interviews/${interviewId}/finish`, { regrade: true });
      toast.success("Re-graded with strict scoring");
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant={variant} size={variant === "ghost" ? "sm" : "md"} onClick={regrade} disabled={busy} className="shrink-0">
      {busy ? "Grading each answer…" : variant === "ghost" ? "Re-grade this interview" : "Re-grade strictly"}
    </Button>
  );
}
