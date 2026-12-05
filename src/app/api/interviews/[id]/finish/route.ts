import { NextResponse } from "next/server";
import { jsonError, withUser } from "@/lib/api";
import { generateJson } from "@/lib/gemini";
import { loadInterview, loadTurns } from "@/lib/interview-data";
import { gradePrompt, roleContext, SYSTEM_GRADER, SYSTEM_HIRING_COMMITTEE } from "@/lib/prompts";
import { finalReportSchema, questionGradeSchema, type FinalReport, type QuestionGrade, type Recommendation } from "@/lib/schemas";
import type { CodingSubmissionRow, ProctorKind, TurnRow } from "@/lib/types";

const PENALTY: Record<ProctorKind, number> = {
  tab_hidden: 8,
  fullscreen_exit: 5,
  no_face: 6,
  multiple_faces: 15,
  paste: 4,
};

function recommendationFor(score: number): Recommendation {
  if (score >= 85) return "strong_hire";
  if (score >= 72) return "hire";
  if (score >= 60) return "lean_hire";
  if (score >= 45) return "lean_no_hire";
  return "no_hire";
}

type Ctx = { params: Promise<{ id: string }> };

/**
 * Grades the interview strictly and writes the report.
 * Body `{ regrade: true }` re-grades an interview that was already finished.
 */
export const POST = withUser<Ctx>(async (req, { params }, { supabase }) => {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const interview = await loadInterview(supabase, id);
  if (!interview) return jsonError("Interview not found.", 404);
  if (interview.status === "completed" && !body?.regrade) return NextResponse.json({ ok: true });

  const turns = await loadTurns(supabase, id);
  const questions = interview.plan.questions;
  const context = roleContext(interview);

  // Group the exchange (question, answers, follow-ups) by main question.
  const byQuestion = new Map<number, TurnRow[]>();
  for (const t of turns) {
    if (t.question_index < questions.length) {
      byQuestion.set(t.question_index, [...(byQuestion.get(t.question_index) ?? []), t]);
    }
  }
  // A follow-up reply is stored on the interviewer turn's question_index, so candidate turns carry the right index.
  const answeredIdx = [...new Set(turns.filter((t) => t.speaker === "candidate").map((t) => t.question_index))].filter(
    (i) => i < questions.length,
  );
  if (answeredIdx.length === 0) return jsonError("Answer at least one question before finishing.");

  // 1. Grade every answered question in parallel, strictly.
  const grades: (QuestionGrade | null)[] = questions.map(() => null);
  await Promise.all(
    answeredIdx.map(async (qi) => {
      grades[qi] = await generateJson({
        schema: questionGradeSchema,
        system: SYSTEM_GRADER,
        temperature: 0.2,
        thinking: "medium",
        label: `grade Q${qi + 1}`,
        prompt: gradePrompt({
          roleContext: context,
          question: questions[qi],
          questionNumber: qi + 1,
          exchange: (byQuestion.get(qi) ?? []).map((t) => ({ speaker: t.speaker, content: t.content })),
        }),
      });
    }),
  );

  const [{ data: coding }, { data: events }] = await Promise.all([
    supabase.from("coding_submissions").select("*").eq("interview_id", id).order("created_at", { ascending: false }).limit(1),
    supabase.from("proctor_events").select("kind").eq("interview_id", id),
  ]);
  const latestCoding = (coding?.[0] ?? null) as CodingSubmissionRow | null;
  const integrity = Math.max(0, 100 - (events ?? []).reduce((sum, e) => sum + (PENALTY[e.kind as ProctorKind] ?? 0), 0));

  // 2. Overall score is computed, not chosen by the AI. Unanswered questions count as zero.
  const spoken = (grades.reduce((sum, g) => sum + (g?.score ?? 0), 0) / questions.length) * 10;
  const overall = Math.round(interview.include_coding ? spoken * 0.75 + (latestCoding?.score ?? 0) * 0.25 : spoken);

  // 3. The committee writes the debrief from the grades.
  const gradeSummary = questions
    .map((q, i) => {
      const g = grades[i];
      if (!g) return `Q${i + 1} [${q.kind}, ${q.skill}]: NOT ANSWERED (scored 0).`;
      return `Q${i + 1} [${q.kind}, ${q.skill}] ${g.score}/10${g.answered_the_question ? "" : " (did not answer the question asked)"}. ${g.verdict} Missed: ${g.missed_points.join("; ") || "nothing"}. Delivery: ${g.delivery_issues.join("; ") || "no issues"}.`;
    })
    .join("\n");
  const transcript = turns
    .map((t) => `${t.speaker === "interviewer" ? "Interviewer" : "Candidate"}: ${t.content}`)
    .join("\n")
    .slice(0, 30000);

  const debrief = await generateJson({
    schema: finalReportSchema,
    system: SYSTEM_HIRING_COMMITTEE,
    temperature: 0.3,
    thinking: "low",
    label: "debrief",
    prompt: `${context}
Interview type: ${interview.interview_type}, difficulty: ${interview.difficulty}.
Answered ${answeredIdx.length} of ${questions.length} questions. Computed overall score: ${overall}/100.

Per-question grades:
${gradeSummary}

${latestCoding?.review ? `Coding round (${latestCoding.language}): ${latestCoding.score}/100. ${latestCoding.review.correctness} Issues: ${latestCoding.review.issues.join("; ")}` : interview.include_coding ? "Coding round: not attempted (scored 0)." : "No coding round."}

Transcript:
${transcript}`,
  });

  const report: FinalReport = {
    ...debrief,
    overall_score: overall,
    recommendation: recommendationFor(overall),
    answered_count: answeredIdx.length,
    total_questions: questions.length,
    question_grades: grades,
    grading: "strict",
  };

  const { error } = await supabase
    .from("interviews")
    .update({
      status: "completed",
      overall_score: overall,
      skill_scores: debrief.skill_scores,
      summary: report,
      integrity_score: integrity,
      completed_at: interview.completed_at ?? new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw error;

  return NextResponse.json({ ok: true });
});
