import { NextResponse } from "next/server";
import { jsonError, withUser } from "@/lib/api";
import { generateJson } from "@/lib/gemini";
import { finalEvaluations, loadInterview, loadTurns } from "@/lib/interview-data";
import { roleContext, SYSTEM_HIRING_COMMITTEE } from "@/lib/prompts";
import { finalReportSchema } from "@/lib/schemas";
import type { CodingSubmissionRow, ProctorKind } from "@/lib/types";

const PENALTY: Record<ProctorKind, number> = {
  tab_hidden: 8,
  fullscreen_exit: 5,
  no_face: 6,
  multiple_faces: 15,
  paste: 4,
};

type Ctx = { params: Promise<{ id: string }> };

export const POST = withUser<Ctx>(async (_req, { params }, { supabase }) => {
  const { id } = await params;
  const interview = await loadInterview(supabase, id);
  if (!interview) return jsonError("Interview not found.", 404);
  if (interview.status === "completed") return NextResponse.json({ ok: true });

  const turns = await loadTurns(supabase, id);
  const answered = finalEvaluations(turns);
  if (answered.length === 0) return jsonError("Answer at least one question before finishing.");

  const [{ data: coding }, { data: events }] = await Promise.all([
    supabase
      .from("coding_submissions")
      .select("*")
      .eq("interview_id", id)
      .order("created_at", { ascending: false })
      .limit(1),
    supabase.from("proctor_events").select("kind").eq("interview_id", id),
  ]);

  const latestCoding = (coding?.[0] ?? null) as CodingSubmissionRow | null;
  const penalty = (events ?? []).reduce((sum, e) => sum + (PENALTY[e.kind as ProctorKind] ?? 0), 0);
  const integrity = Math.max(0, 100 - penalty);

  const questions = interview.plan.questions;
  const transcript = turns
    .map((t) => `${t.speaker === "interviewer" ? "Interviewer" : "Candidate"}: ${t.content}`)
    .join("\n")
    .slice(0, 30000);
  const evalSummary = answered
    .map((t) => {
      const q = questions[t.question_index];
      const e = t.evaluation!;
      return `Q${t.question_index + 1} [${q?.kind}, ${q?.skill}] score ${e.score}/10, communication ${e.communication}/10. Missed: ${e.missed_points.join("; ") || "nothing"}`;
    })
    .join("\n");

  const report = await generateJson({
    schema: finalReportSchema,
    system: SYSTEM_HIRING_COMMITTEE,
    temperature: 0.4,
    prompt: `${roleContext(interview)}
Interview type: ${interview.interview_type}, difficulty: ${interview.difficulty}.
Answered ${answered.length} of ${questions.length} questions.

Per-answer evaluations:
${evalSummary}

${latestCoding?.review ? `Coding round (${latestCoding.language}): score ${latestCoding.score}/100. ${latestCoding.review.correctness}` : interview.include_coding ? "Coding round: not attempted." : "No coding round."}

Transcript:
${transcript}`,
  });

  const { error } = await supabase
    .from("interviews")
    .update({
      status: "completed",
      overall_score: report.overall_score,
      skill_scores: report.skill_scores,
      summary: report,
      integrity_score: integrity,
      completed_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw error;

  return NextResponse.json({ ok: true });
});
