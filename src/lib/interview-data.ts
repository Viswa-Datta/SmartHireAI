import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { InterviewRow, TurnRow } from "./types";

export async function loadInterview(supabase: SupabaseClient, id: string) {
  const { data } = await supabase.from("interviews").select("*").eq("id", id).maybeSingle();
  return data as InterviewRow | null;
}

export async function loadTurns(supabase: SupabaseClient, id: string) {
  const { data } = await supabase.from("interview_turns").select("*").eq("interview_id", id).order("seq");
  return (data ?? []) as TurnRow[];
}

/** The last evaluation for each main question, in question order. */
export function finalEvaluations(turns: TurnRow[]) {
  const byQuestion = new Map<number, TurnRow>();
  for (const t of turns) {
    if (t.speaker === "candidate" && t.evaluation) byQuestion.set(t.question_index, t);
  }
  return [...byQuestion.entries()].sort((a, b) => a[0] - b[0]).map(([, t]) => t);
}

export function closingLine(includeCoding: boolean) {
  return includeCoding
    ? "That's all my spoken questions. Next is a short coding exercise; take a breath and continue when you're ready."
    : "That's the end of my questions. Thank you, that was a good conversation. Your report will be ready in a moment.";
}
