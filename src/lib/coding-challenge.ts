import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { generateJson } from "./gemini";
import { codingPrompt, SYSTEM_INTERVIEW_DESIGNER } from "./prompts";
import { codingChallengeSchema, type CodingChallenge } from "./schemas";
import type { InterviewRow } from "./types";

/**
 * Writes the coding problem for an interview if it doesn't have one yet.
 * Called in the background right after the interview is created, and again
 * from the coding page in case that background run didn't finish.
 */
export async function ensureCodingChallenge(
  supabase: SupabaseClient,
  interview: Pick<InterviewRow, "id" | "role" | "experience_level" | "difficulty" | "job_description" | "include_coding">,
): Promise<CodingChallenge | null> {
  if (!interview.include_coding) return null;

  const { data: fresh } = await supabase.from("interviews").select("plan").eq("id", interview.id).maybeSingle();
  if (!fresh) return null;
  if (fresh.plan?.coding) return fresh.plan.coding as CodingChallenge;

  const coding = await generateJson({
    schema: codingChallengeSchema,
    system: SYSTEM_INTERVIEW_DESIGNER,
    temperature: 0.7,
    thinking: "low",
    label: "coding problem",
    prompt: codingPrompt(interview),
  });

  // Re-read so we don't overwrite a plan another request just saved.
  const { data: latest } = await supabase.from("interviews").select("plan").eq("id", interview.id).maybeSingle();
  if (!latest) return null;
  if (latest.plan?.coding) return latest.plan.coding as CodingChallenge;
  await supabase.from("interviews").update({ plan: { ...latest.plan, coding } }).eq("id", interview.id);
  return coding;
}
