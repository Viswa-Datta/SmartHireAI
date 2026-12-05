import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader, PageSkeleton, Panel } from "@/components/ui/misc";
import { SKILL_LABELS, type SkillScores } from "@/lib/schemas";
import { getSession } from "@/lib/supabase/server";
import { bandText, cn, formatDate, scoreBand, titleCase } from "@/lib/utils";
import { ScoreTrend, SkillBars } from "./charts";

export const metadata: Metadata = { title: "Progress" };

export default function AnalyticsPage() {
  return (
    <>
      <PageHeader title="Progress" description="How your interview scores are moving, and which skills need the most work." />
      <Suspense fallback={<PageSkeleton />}>
        <Analytics />
      </Suspense>
    </>
  );
}

async function Analytics() {
  const { supabase } = await getSession();
  const { data } = await supabase
    .from("interviews")
    .select("id, role, company, interview_type, overall_score, skill_scores, completed_at, integrity_score")
    .eq("status", "completed")
    .not("overall_score", "is", null)
    .order("completed_at", { ascending: true });

  const rows = data ?? [];
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No finished interviews yet"
        body="Finish one interview and your scores start showing up here."
        action={<ButtonLink href="/interviews/new">Set up an interview</ButtonLink>}
      />
    );
  }

  const scores = rows.map((r) => r.overall_score as number);
  const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  const best = Math.max(...scores);
  const recent = scores.slice(-3);
  const earlier = scores.slice(0, -3);
  const delta = earlier.length
    ? Math.round(recent.reduce((a, b) => a + b, 0) / recent.length - earlier.reduce((a, b) => a + b, 0) / earlier.length)
    : null;

  const skillKeys = Object.keys(SKILL_LABELS) as (keyof SkillScores)[];
  const skillAvg = skillKeys
    .map((k) => {
      const vals = rows.map((r) => (r.skill_scores as SkillScores | null)?.[k]).filter((v): v is number => typeof v === "number");
      return { skill: SKILL_LABELS[k], score: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0 };
    })
    .sort((a, b) => b.score - a.score);
  const weakest = skillAvg.at(-1)!;

  const trend = rows.map((r) => ({
    label: formatDate(r.completed_at!),
    score: r.overall_score as number,
    role: r.role,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-px bg-line border border-line rounded-panel overflow-hidden sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Interviews finished" value={String(rows.length)} />
        <Stat label="Average score" value={String(avg)} band={scoreBand(avg)} />
        <Stat label="Best score" value={String(best)} band={scoreBand(best)} />
        <Stat
          label="Last 3 vs. earlier"
          value={delta == null ? "—" : `${delta > 0 ? "+" : ""}${delta}`}
          note={delta == null ? "Needs 4 or more interviews" : delta >= 0 ? "Improving" : "Slipping"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel className="p-6">
          <h2 className="font-semibold">Overall score by session</h2>
          <p className="text-sm text-muted mb-4">Each point is one finished interview.</p>
          <ScoreTrend data={trend} />
        </Panel>
        <Panel className="p-6">
          <h2 className="font-semibold">Average by skill</h2>
          <p className="text-sm text-muted mb-4">
            Weakest right now: <span className="text-ink font-medium">{weakest.skill}</span> at {weakest.score}.
          </p>
          <SkillBars data={skillAvg} />
        </Panel>
      </div>

      <Panel className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="text-left font-semibold px-6 pt-5 pb-3">All finished interviews</caption>
          <thead className="text-muted text-left">
            <tr className="border-b border-line">
              <th className="font-normal px-6 py-2">Date</th>
              <th className="font-normal px-3 py-2">Role</th>
              <th className="font-normal px-3 py-2">Type</th>
              <th className="font-normal px-3 py-2 text-right">Presence</th>
              <th className="font-normal px-6 py-2 text-right">Score</th>
            </tr>
          </thead>
          <tbody>
            {[...rows].reverse().map((r) => (
              <tr key={r.id} className="border-b border-line last:border-0 hover:bg-paper">
                <td className="px-6 py-2.5 whitespace-nowrap">{formatDate(r.completed_at!)}</td>
                <td className="px-3 py-2.5">
                  <Link href={`/interviews/${r.id}/report`} className="hover:underline">
                    {r.role}
                    {r.company ? <span className="text-muted"> at {r.company}</span> : null}
                  </Link>
                </td>
                <td className="px-3 py-2.5">{titleCase(r.interview_type)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{r.integrity_score ?? "—"}</td>
                <td className={cn("px-6 py-2.5 text-right font-semibold tabular-nums", bandText[scoreBand(r.overall_score)])}>
                  {r.overall_score}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}

function Stat({ label, value, note, band }: { label: string; value: string; note?: string; band?: ReturnType<typeof scoreBand> }) {
  return (
    <div className="bg-surface px-6 py-5">
      <div className="text-sm text-muted">{label}</div>
      <div className={cn("mt-1 text-3xl font-semibold tabular-nums", band ? bandText[band] : "")}>{value}</div>
      {note && <div className="text-xs text-muted mt-1">{note}</div>}
    </div>
  );
}
