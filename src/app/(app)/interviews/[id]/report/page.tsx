import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader, PageSkeleton, Panel, ScoreMeter, Tag } from "@/components/ui/misc";
import { finalEvaluations, loadInterview, loadTurns } from "@/lib/interview-data";
import { RECOMMENDATION_LABELS, SKILL_LABELS, type QuestionGrade, type SkillScores } from "@/lib/schemas";
import { getSession } from "@/lib/supabase/server";
import { PROCTOR_LABELS, type CodingSubmissionRow, type ProctorKind } from "@/lib/types";
import { bandText, cn, formatDate, scoreBand, titleCase } from "@/lib/utils";
import { DownloadReport, type ReportData } from "./download-report";
import { RegradeButton } from "./regrade-button";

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
  const strict = s.grading === "strict" && Array.isArray(s.question_grades);
  const coding = (codingRows?.[0] ?? null) as CodingSubmissionRow | null;
  const questions = interview.plan.questions;
  const eventCounts = (events ?? []).reduce<Partial<Record<ProctorKind, number>>>((acc, e) => {
    const k = e.kind as ProctorKind;
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});

  // Candidate's words per main question (main answer + follow-up answers).
  const answerText = new Map<number, string[]>();
  for (const t of turns) {
    if (t.speaker === "candidate") answerText.set(t.question_index, [...(answerText.get(t.question_index) ?? []), t.content]);
  }

  // Older reports (before strict grading) only have the live evaluations.
  const legacy = new Map(finalEvaluations(turns).map((t) => [t.question_index, t.evaluation!]));
  const rows = questions.map((q, i) => {
    const g: QuestionGrade | null | undefined = strict ? s.question_grades![i] : undefined;
    const e = legacy.get(i);
    return {
      i,
      q,
      answers: answerText.get(i) ?? [],
      grade: g ?? null,
      legacy: !strict ? (e ?? null) : null,
      score: g ? g.score : !strict && e ? e.score : null,
    };
  });
  const answered = rows.filter((r) => r.answers.length > 0).length;
  const total = s.total_questions ?? questions.length;

  const pdfData: ReportData = {
    role: interview.role,
    company: interview.company,
    date: formatDate(interview.completed_at ?? interview.created_at),
    type: `${titleCase(interview.interview_type)}, ${interview.difficulty}`,
    overall: s.overall_score,
    recommendation: RECOMMENDATION_LABELS[s.recommendation],
    headline: s.headline,
    coverage: `Answered ${answered} of ${total} questions`,
    skills: (Object.keys(SKILL_LABELS) as (keyof SkillScores)[]).map((k) => [SKILL_LABELS[k], s.skill_scores[k]]),
    integrity: interview.integrity_score,
    strengths: s.strengths,
    redFlags: s.red_flags ?? [],
    improvements: s.improvements.map((x) => ({ area: x.area, advice: x.advice, evidence: x.evidence })),
    plan: s.practice_plan,
    answers: rows.map((r) => ({
      question: r.q.text,
      answer: r.answers.join(" / "),
      score: r.score,
      verdict: r.grade?.verdict ?? r.legacy?.feedback ?? "Not answered.",
      evidence: r.grade?.evidence ?? [],
      modelAnswer: r.grade?.model_answer ?? null,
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

      {!strict && (
        <Panel className="p-5 mb-6 flex flex-col sm:flex-row sm:items-center gap-4 border-marker bg-marker-soft/60">
          <p className="flex-1 text-[0.9375rem]">
            This report used the older, lenient grading. Re-grade it with strict scoring: each answer is checked against a
            rubric, every criticism quotes your words, and you get a model answer for each question.
          </p>
          <RegradeButton interviewId={interview.id} />
        </Panel>
      )}

      {/* Summary */}
      <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
        <Panel className="p-6">
          <div className="text-sm text-muted">Overall</div>
          <div className={cn("text-7xl font-semibold tabular-nums tracking-tight", bandText[scoreBand(s.overall_score)])}>
            {s.overall_score}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Tag tone={s.overall_score >= 72 ? "accent" : s.overall_score >= 50 ? "marker" : "weak"}>
              {RECOMMENDATION_LABELS[s.recommendation]}
            </Tag>
            <Tag tone={answered < total ? "weak" : "neutral"}>
              Answered {answered} of {total}
            </Tag>
          </div>
          <p className="mt-4 transcript text-base">{s.headline}</p>
          {strict && (
            <p className="mt-3 text-xs text-muted">
              Average of your answer scores across all {total} questions; unanswered questions count as 0
              {interview.include_coding ? ", with the coding round worth 25%" : ""}.
            </p>
          )}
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

          {(s.red_flags?.length ?? 0) > 0 && (
            <div className="mt-8">
              <h3 className="font-semibold text-sm text-weak">Would get you rejected in a real loop</h3>
              <ul className="mt-2 flex flex-col gap-2 text-[0.9375rem]">
                {s.red_flags!.map((x) => (
                  <li key={x} className="pl-3 border-l-2 border-weak">
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="font-semibold text-sm">What went well</h3>
              {s.strengths.length ? (
                <ul className="mt-2 flex flex-col gap-2 text-[0.9375rem]">
                  {s.strengths.map((x) => (
                    <li key={x} className="pl-3 border-l-2 border-accent">
                      {x}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-[0.9375rem] text-muted">Nothing in this interview stood out as a strength yet.</p>
              )}
            </div>
            <div>
              <h3 className="font-semibold text-sm">What to fix</h3>
              <ul className="mt-2 flex flex-col gap-3 text-[0.9375rem]">
                {s.improvements.map((x) => (
                  <li key={x.area} className="pl-3 border-l-2 border-weak">
                    <span className="font-medium">{x.area}. </span>
                    {x.evidence && <span className="block text-sm text-muted mt-0.5">{x.evidence}</span>}
                    <span className="block text-ink-soft mt-0.5">{x.advice}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Panel>
      </div>

      {/* Per question */}
      <h2 className="mt-12 mb-4 text-xl font-semibold">Question by question</h2>
      <div className="flex flex-col gap-4">
        {rows.map((r) => {
          const covered = r.grade?.covered_points ?? r.legacy?.covered_points ?? [];
          const missed = r.answers.length ? (r.grade?.missed_points ?? r.legacy?.missed_points ?? []) : r.q.ideal_points;
          return (
            <Panel key={r.i} className="grid md:grid-cols-[1fr_15rem]">
              <div className="p-6">
                <div className="text-sm text-muted">
                  Question {r.i + 1}, {r.q.kind}, {r.q.skill}
                </div>
                <p className="mt-1 transcript font-medium">{r.q.text}</p>

                {r.answers.length === 0 ? (
                  <p className="mt-4 text-[0.9375rem] text-weak">Not answered. This counts as 0 toward your overall score.</p>
                ) : (
                  <>
                    <div className="mt-4 flex flex-col gap-3 transcript text-base text-ink-soft">
                      {r.answers.map((txt, k) => (
                        <p key={k} className="pl-4 border-l-2 border-line">
                          {txt}
                        </p>
                      ))}
                    </div>

                    {r.grade ? (
                      <>
                        <p className="mt-4 text-[0.9375rem] font-medium">{r.grade.verdict}</p>

                        {r.grade.evidence.length > 0 && (
                          <ul className="mt-3 flex flex-col gap-2 text-[0.9375rem]">
                            {r.grade.evidence.map((ev, k) => (
                              <li key={k}>
                                <span className="transcript text-base marker-weak">“{ev.quote}”</span>
                                <span className="block text-ink-soft text-sm mt-0.5">{ev.problem}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {r.grade.delivery_issues.length > 0 && (
                          <div className="mt-4">
                            <div className="text-sm font-medium">Delivery</div>
                            <ul className="mt-1 list-disc pl-5 text-sm text-ink-soft">
                              {r.grade.delivery_issues.map((d) => (
                                <li key={d}>{d}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <details className="mt-5">
                          <summary className="cursor-pointer text-sm font-medium text-accent">
                            What a strong answer sounds like (example details)
                          </summary>
                          <p className="mt-2 transcript text-base pl-4 border-l-2 border-marker">{r.grade.model_answer}</p>
                        </details>
                      </>
                    ) : (
                      r.legacy && <p className="mt-4 text-[0.9375rem]">{r.legacy.feedback}</p>
                    )}
                  </>
                )}
              </div>

              <aside className="border-t md:border-t-0 md:border-l border-line p-5 bg-paper/60 text-sm flex flex-col gap-4">
                <div>
                  <div className="text-muted">Score</div>
                  <div className={cn("text-3xl font-semibold tabular-nums", bandText[scoreBand((r.score ?? 0) * 10)])}>
                    {r.score ?? 0}
                    <span className="text-base text-muted font-normal"> / 10</span>
                  </div>
                  {r.grade && !r.grade.answered_the_question && (
                    <div className="mt-1">
                      <Tag tone="weak">Didn’t answer the question</Tag>
                    </div>
                  )}
                </div>
                {covered.length > 0 && (
                  <div>
                    <div className="text-muted mb-1">Covered</div>
                    <ul className="flex flex-col gap-1">
                      {covered.map((p) => (
                        <li key={p}>
                          <span className="marker">{p}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {missed.length > 0 && (
                  <div>
                    <div className="text-muted mb-1">{r.answers.length ? "Missed" : "What it was testing"}</div>
                    <ul className="flex flex-col gap-1 text-weak">
                      {missed.map((p) => (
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

      {strict && (
        <div className="mt-8 flex justify-end">
          <RegradeButton interviewId={interview.id} variant="ghost" />
        </div>
      )}
    </>
  );
}
