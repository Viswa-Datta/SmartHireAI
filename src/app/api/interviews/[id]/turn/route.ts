import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, withUser } from "@/lib/api";
import { generateJson } from "@/lib/gemini";
import { closingLine, loadInterview, loadTurns } from "@/lib/interview-data";
import { SYSTEM_INTERVIEWER, turnPrompt } from "@/lib/prompts";
import { turnResultSchema } from "@/lib/schemas";

const bodySchema = z.union([
  z.object({ start: z.literal(true) }),
  z.object({ answer: z.string().trim().min(1, "Say or type an answer first.").max(8000) }),
]);

type Ctx = { params: Promise<{ id: string }> };

export const POST = withUser<Ctx>(async (req, { params }, { supabase, user }) => {
  const { id } = await params;
  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid request.");

  const interview = await loadInterview(supabase, id);
  if (!interview) return jsonError("Interview not found.", 404);
  if (interview.status === "completed") return jsonError("This interview is already finished.", 409);

  const questions = interview.plan.questions;
  const turns = await loadTurns(supabase, id);

  /* ---- Opening ---- */
  if ("start" in parsed.data) {
    if (turns.length > 0) return NextResponse.json({ turns: [] });
    const opening = {
      interview_id: id,
      user_id: user.id,
      seq: 0,
      speaker: "interviewer",
      content: `${interview.plan.opening} ${questions[0].text}`,
      question_index: 0,
      is_follow_up: false,
    };
    const { data, error } = await supabase.from("interview_turns").insert(opening).select("*");
    if (error) throw error;
    await supabase
      .from("interviews")
      .update({ status: "in_progress", started_at: new Date().toISOString() })
      .eq("id", id);
    return NextResponse.json({ turns: data });
  }

  /* ---- Answer ---- */
  const last = turns.at(-1);
  if (!last || last.speaker !== "interviewer") return jsonError("Wait for the interviewer's question.", 409);
  const qIdx = last.question_index;
  if (qIdx >= questions.length) return jsonError("All questions are answered.", 409);

  const exchange = turns.filter((t) => t.question_index === qIdx);
  const followUpsUsed = exchange.filter((t) => t.speaker === "interviewer" && t.is_follow_up).length;
  const maxFollowUps = interview.difficulty === "hard" ? 2 : 1;
  const isLast = qIdx === questions.length - 1;

  const result = await generateJson({
    schema: turnResultSchema,
    system: SYSTEM_INTERVIEWER,
    temperature: 0.5,
    thinking: "minimal",
    label: "turn",
    prompt: turnPrompt({
      question: questions[qIdx],
      questionNumber: qIdx + 1,
      totalQuestions: questions.length,
      priorExchange: exchange.slice(1).map((t) => ({
        speaker: t.speaker === "interviewer" ? "Interviewer follow-up" : "Candidate",
        content: t.content,
      })),
      answer: parsed.data.answer,
      followUpsUsed,
      maxFollowUps,
      isLastQuestion: isLast,
    }),
  });

  const followUp = result.action === "follow_up" && followUpsUsed < maxFollowUps;
  const nextIdx = followUp ? qIdx : qIdx + 1;
  const done = nextIdx >= questions.length;
  const reply = followUp
    ? result.interviewer_reply
    : done
      ? `${result.interviewer_reply} ${closingLine(interview.include_coding)}`
      : `${result.interviewer_reply} ${questions[nextIdx].text}`;

  const { data, error } = await supabase
    .from("interview_turns")
    .insert([
      {
        interview_id: id,
        user_id: user.id,
        seq: last.seq + 1,
        speaker: "candidate",
        content: parsed.data.answer,
        question_index: qIdx,
        is_follow_up: last.is_follow_up,
        evaluation: result.evaluation,
      },
      {
        interview_id: id,
        user_id: user.id,
        seq: last.seq + 2,
        speaker: "interviewer",
        content: reply,
        question_index: nextIdx,
        is_follow_up: followUp,
      },
    ])
    .select("*");
  if (error) throw error;

  return NextResponse.json({ turns: data, done });
});
