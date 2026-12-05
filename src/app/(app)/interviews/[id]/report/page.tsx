import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader, PageSkeleton, Panel, ScoreMeter, Tag } from "@/components/ui/misc";
import { finalEvaluations, loadInterview, loadTurns } from "@/lib/interview-data";
import { RECOMMENDATION_LABELS, SKILL_LABELS, type SkillScores } from "@/lib/schemas";
import { getSession } from "@/lib/supabase/server";
import { PROCTOR_LABELS, type CodingSubmissionRow, type ProctorKind } from "@/lib/types";
import { bandText, cn, formatDate, scoreBand, titleCase } from "@/lib/utils";
import { DownloadReport, type ReportData } from "./download-report";

export const metadata: Metadata = { title: "Interview report" };

export default function Page({ params }: PageProps<"/interviews/[id]/report">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Report params={params} />
    </Suspense>
  );
}

async function Report({ params }: { params: PageProps<"/interviews/[id]/report">["params"] }) {
  const { id } = await params;
  const { supabase } = await getSession();
  const interview = await loadInterview(supabase, id);
  if (!interview) notFound();
  if (interview.status !== "completed" || !interview.summary) redirect(`/interviews/${id}`);

  const [turns, { data: codingRows }, { data: events }] = await Promise.all([
    loadTurns(supabase, id),
    supabase.from("coding_submissions").select("*").eq("interview_id", id).order("created_at", { ascending: false }).limit(1),
    supabase.from("proctor_events").select("kind").eq("interview_id", id),
  ]);

  const s = interview.summary;
  const coding = (codingRows?.[0] ?? null) as CodingSubmissionRow | null;
  const questions = interview.plan.questions;
  const answers = finalEvaluations(turns);
  const eventCounts = (events ?? []).reduce<Partial<Record<ProctorKind, number>>>((acc, e) => {
    const k = e.kind as ProctorKind;
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});

  // Full candidate answer text per question (main answer + follow-up answers).
  const answerText = new Map<number, string[]>();
  for (const t of turns) {
    if (t.speaker === "candidate") answerText.set(t.question_index, [...(answerText.get(t.question_index) ?? []), t.content]);
  }

  const pdfData: ReportData = {
    role: interview.role,
    company: interview.company,
    date: formatDate(interview.completed_at ?? interview.created_at),
    type: `${titleCase(interview.interview_type)}, ${interview.difficulty}`,
    overall: s.overall_score,
    recommendation: RECOMMENDATION_LABELS[s.recommendation],
    headline: s.headline,
    skills: (Object.keys(SKILL_LABELS) as (keyof SkillScores)[]).map((k) => [SKILL_LABELS[k], s.skill_scores[k]]),
    integrity: interview.integrity_score,
    strengths: s.strengths,
    improvements: s.improvements,
    plan: s.practice_plan,
    answers: answers.map((a) => ({
      question: questions[a.question_index]?.text ?? "",
      answer: (answerText.get(a.question_index) ?? []).join(" / "),
      score: a.evaluation!.score,
      feedback: a.evaluation!.feedback,
    })),
    coding: coding?.review ? { score: coding.score ?? 0, summary: coding.review.correctness } : null,
  };

  return (
    <>
      <PageHeader
        title={`${interview.role}${interview.company ? ` at ${interview.company}` : ""}`}
        description={`Report for your ${interview.interview_type} interview on ${pdfData.date}.`}
        actions={
          <>
            <DownloadReport data={pdfData} />
            <ButtonLink href={interview.analysis_id ? `/interviews/new?analysis=${interview.analysis_id}` : "/interviews/new"}>
              Practice again
            </ButtonLink>
          </>
        }
      />

      {/* Summary */}
      <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
        <Panel className="p-6">
          <div className="text-sm text-muted">Overall</div>
          <div className={cn("text-7xl font-semibold tabular-nums tracking-tight", bandText[scoreBand(s.overall_score)])}>
            {s.overall_score}
          </div>
          <div className="mt-2">
            <Tag tone={s.overall_score >= 70 ? "accent" : s.overall_score >= 50 ? "marker" : "weak"}>
              {RECOMMENDATION_LABELS[s.recommendation]}
            </Tag>
          </div>
          <p className="mt-4 transcript text-base">{s.headline}</p>
          {interview.integrity_score != null && (
            <div className="mt-6 pt-5 border-t border-line">
              <ScoreMeter label="Presence score" score={interview.integrity_score} />
              {Object.keys(eventCounts).length > 0 ? (
                <ul className="mt-2 text-xs text-muted flex flex-col gap-0.5">
                  {(Object.entries(eventCounts) as [ProctorKind, number][]).map(([k, n]) => (
                    <li key={k}>
                      {PROCTOR_LABELS[k]}: {n}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-muted">No presence flags.</p>
              )}
            </div>
          )}
        </Panel>

        <Panel className="p-6">
          <h2 className="font-semibold">Skill breakdown</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {(Object.keys(SKILL_LABELS) as (keyof SkillScores)[]).map((k) => (
              <ScoreMeter key={k} label={SKILL_LABELS[k]} score={s.skill_scores[k]} />
            ))}
            {coding?.score != null && <ScoreMeter label="Coding round" score={coding.score} />}
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="font-semibold text-sm">What went well</h3>
              <ul className="mt-2 flex flex-col gap-2 text-[0.9375rem]">
                {s.strengths.map((x) => (
                  <li key={x} className="pl-3 border-l-2 border-accent">
                    {x}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-sm">What to work on</h3>
              <ul className="mt-2 flex flex-col gap-2 text-[0.9375rem]">
                {s.improvements.map((x) => (
                  <li key={x.area} className="pl-3 border-l-2 border-weak">
                    <span className="font-medium">{x.area}. </span>
                    <span className="text-ink-soft">{x.advice}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Panel>
      </div>

      {/* Marked-up answers */}
      <h2 className="mt-12 mb-4 text-xl font-semibold">Your answers, marked up</h2>
      <div className="flex flex-col gap-4">
        {answers.map((a) => {
          const q = questions[a.question_index];
          const e = a.evaluation!;
          return (
            <Panel key={a.id} className="grid md:grid-cols-[1fr_15rem]">
              <div className="p-6">
                <div className="text-sm text-muted">
                  Question {a.question_index + 1}, {q?.kind}, {q?.skill}
                </div>
                <p className="mt-1 transcript font-medium">{q?.text}</p>
                <div className="mt-4 flex flex-col gap-3 transcript text-base text-ink-soft">
                  {(answerText.get(a.question_index) ?? []).map((txt, i) => (
                    <p key={i} className="pl-4 border-l-2 border-line">
                      {txt}
                    </p>
                  ))}
                </div>
                <p className="mt-4 text-[0.9375rem]">{e.feedback}</p>
              </div>
              <aside className="border-t md:border-t-0 md:border-l border-line p-5 bg-paper/60 text-sm flex flex-col gap-4">
                <div>
                  <div className="text-muted">Score</div>
                  <div className={cn("text-3xl font-semibold tabular-nums", bandText[scoreBand(e.score * 10)])}>
                    {e.score}
                    <span className="text-base text-muted font-normal"> / 10</span>
                  </div>
                </div>
                {e.covered_points.length > 0 && (
                  <div>
                    <div className="text-muted mb-1">Covered</div>
                    <ul className="flex flex-col gap-1">
                      {e.covered_points.map((p) => (
                        <li key={p}>
                          <span className="marker">{p}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {e.missed_points.length > 0 && (
                  <div>
                    <div className="text-muted mb-1">Missed</div>
                    <ul className="flex flex-col gap-1 text-weak">
                      {e.missed_points.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </aside>
            </Panel>
          );
        })}
      </div>

      {coding?.review && (
        <>
          <h2 className="mt-12 mb-4 text-xl font-semibold">Coding round</h2>
          <Panel className="p-6 grid gap-6 md:grid-cols-[10rem_1fr]">
            <div>
              <ScoreMeter score={coding.score} label={titleCase(coding.language)} />
            </div>
            <div className="text-[0.9375rem] flex flex-col gap-2">
              <p>{coding.review.correctness}</p>
              <p className="text-ink-soft">
                Time {coding.review.time_complexity}, space {coding.review.space_complexity}. {coding.review.code_quality}
              </p>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-accent">Show your code</summary>
                <pre className="mt-2 text-xs bg-paper border border-line rounded-control p-4 overflow-x-auto">{coding.code}</pre>
              </details>
            </div>
          </Panel>
        </>
      )}

      <h2 className="mt-12 mb-4 text-xl font-semibold">Practice plan for this week</h2>
      <Panel className="p-6">
        <ol className="flex flex-col gap-3 list-decimal pl-5 marker:text-muted">
          {s.practice_plan.map((p) => (
            <li key={p} className="pl-1 text-[0.9375rem]">
              {p}
            </li>
          ))}
        </ol>
      </Panel>
    </>
  );
}
