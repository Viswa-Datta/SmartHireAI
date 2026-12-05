import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { InterviewList } from "@/components/interview-list";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageSkeleton, Panel } from "@/components/ui/misc";
import { SKILL_LABELS, type SkillScores } from "@/lib/schemas";
import { getSession } from "@/lib/supabase/server";
import { bandText, cn, formatDate, scoreBand } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const { supabase, user } = await getSession();
  const [{ data: profile }, { data: interviews }, { data: analyses }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user!.id).maybeSingle(),
    supabase
      .from("interviews")
      .select("id, role, company, interview_type, difficulty, status, overall_score, created_at, include_coding, skill_scores")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("resume_analyses").select("id, job_title, company, match_score, created_at").order("created_at", { ascending: false }).limit(4),
  ]);

  const firstName = (profile?.full_name || user!.email || "").split(/[\s@]/)[0];
  const all = interviews ?? [];
  const done = all.filter((i) => i.status === "completed" && i.overall_score != null);
  const pending = all.find((i) => i.status !== "completed");
  const avg = done.length ? Math.round(done.reduce((a, i) => a + (i.overall_score ?? 0), 0) / done.length) : null;

  // Weakest skill across the last five finished interviews
  const keys = Object.keys(SKILL_LABELS) as (keyof SkillScores)[];
  const lastFive = done.slice(0, 5);
  const weakest = lastFive.length
    ? keys
        .map((k) => ({
          k,
          v: lastFive.reduce((a, i) => a + ((i.skill_scores as SkillScores | null)?.[k] ?? 0), 0) / lastFive.length,
        }))
        .sort((a, b) => a.v - b.v)[0]
    : null;

  return (
    <>
      <header className="pb-8 mb-8 border-b border-line flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[2rem] leading-tight font-semibold tracking-[-0.02em]">
            {firstName ? `Welcome back, ${firstName}.` : "Welcome back."}
          </h1>
          <p className="mt-1.5 text-muted">
            {done.length === 0
              ? "Start with a resume match, or jump straight into a practice interview."
              : `You've finished ${done.length} interview${done.length === 1 ? "" : "s"}${avg != null ? ` with an average of ${avg}` : ""}.`}
          </p>
        </div>
        <div className="flex gap-2">
          <ButtonLink href="/resume" variant="secondary">
            Match a resume
          </ButtonLink>
          <ButtonLink href="/interviews/new">New interview</ButtonLink>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6 min-w-0">
          {pending && (
            <Panel className="p-5 flex flex-col sm:flex-row sm:items-center gap-4 border-marker bg-marker-soft/60">
              <div className="flex-1">
                <div className="text-sm text-muted">{pending.status === "in_progress" ? "Unfinished interview" : "Ready to start"}</div>
                <div className="font-semibold">
                  {pending.role}
                  {pending.company ? ` at ${pending.company}` : ""}
                </div>
              </div>
              <ButtonLink href={`/interviews/${pending.id}`}>{pending.status === "in_progress" ? "Resume" : "Start"}</ButtonLink>
            </Panel>
          )}

          <section>
            <div className="flex items-baseline justify-between mb-3">
              <h2 className="font-semibold">Recent interviews</h2>
              {all.length > 0 && (
                <Link href="/interviews" className="text-sm text-accent hover:underline">
                  See all
                </Link>
              )}
            </div>
            {all.length ? (
              <InterviewList items={all.slice(0, 6)} />
            ) : (
              <EmptyState
                title="No interviews yet"
                body="Pick a role and difficulty. Questions are written for that job, read aloud, and scored as you go."
                action={<ButtonLink href="/interviews/new">Set up your first interview</ButtonLink>}
              />
            )}
          </section>
        </div>

        <div className="flex flex-col gap-6">
          {weakest && (
            <Panel className="p-5">
              <div className="text-sm text-muted">Focus area</div>
              <div className="mt-1 text-lg font-semibold">{SKILL_LABELS[weakest.k]}</div>
              <p className="mt-1 text-sm text-ink-soft">
                Your lowest skill across recent interviews, averaging{" "}
                <span className={cn("font-medium", bandText[scoreBand(weakest.v)])}>{Math.round(weakest.v)}</span>.
              </p>
              <Link href="/analytics" className="mt-3 inline-block text-sm text-accent hover:underline">
                View progress
              </Link>
            </Panel>
          )}

          <Panel className="p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">Resume matches</h2>
              <Link href="/resume" className="text-sm text-accent hover:underline">
                New
              </Link>
            </div>
            {analyses?.length ? (
              <ul className="mt-3 flex flex-col gap-3">
                {analyses.map((a) => (
                  <li key={a.id}>
                    <Link href={`/resume/${a.id}`} className="flex items-center gap-3 group">
                      <span className={cn("w-9 font-semibold tabular-nums", bandText[scoreBand(a.match_score)])}>{a.match_score}</span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium truncate group-hover:underline">{a.job_title}</span>
                        <span className="block text-xs text-muted">{formatDate(a.created_at)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">
                Upload your resume and a job posting to see your fit and the skills to close.
              </p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
