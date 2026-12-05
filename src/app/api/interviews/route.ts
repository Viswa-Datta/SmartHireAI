import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, withUser } from "@/lib/api";
import { generateJson } from "@/lib/gemini";
import { codingPrompt, planPrompt, SYSTEM_INTERVIEW_DESIGNER } from "@/lib/prompts";
import { codingChallengeSchema, interviewPlanSchema, type InterviewPlan, type ResumeAnalysis } from "@/lib/schemas";

const bodySchema = z.object({
  role: z.string().trim().min(2, "Add the role you're interviewing for.").max(120),
  company: z.string().trim().max(120).optional().nullable(),
  job_description: z.string().trim().max(12000).optional().nullable(),
  experience_level: z.enum(["intern", "junior", "mid", "senior", "staff"]),
  interview_type: z.enum(["technical", "behavioral", "mixed"]),
  difficulty: z.enum(["easy", "medium", "hard"]),
  question_count: z.number().int().min(3).max(10),
  include_coding: z.boolean(),
  analysis_id: z.uuid().optional().nullable(),
});

export const POST = withUser(async (req, _ctx, { supabase, user }) => {
  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Check the form and try again.");
  const input = parsed.data;

  let resumeSummary: string | null = null;
  let missingSkills: string[] = [];
  if (input.analysis_id) {
    const { data: analysis } = await supabase
      .from("resume_analyses")
      .select("resume_text, result")
      .eq("id", input.analysis_id)
      .maybeSingle();
    if (analysis) {
      const result = analysis.result as ResumeAnalysis;
      resumeSummary = result.resume_summary || analysis.resume_text;
      missingSkills = result.missing_skills?.map((m) => m.skill).slice(0, 5) ?? [];
    }
  }

  const [plan, coding] = await Promise.all([
    generateJson({
      schema: interviewPlanSchema,
      system: SYSTEM_INTERVIEW_DESIGNER,
      temperature: 0.8,
      prompt: planPrompt({ ...input, resume_summary: resumeSummary, missing_skills: missingSkills }),
    }),
    input.include_coding
      ? generateJson({ schema: codingChallengeSchema, system: SYSTEM_INTERVIEW_DESIGNER, temperature: 0.7, prompt: codingPrompt(input) })
      : Promise.resolve(undefined),
  ]);

  const fullPlan: InterviewPlan = { ...plan, questions: plan.questions.slice(0, input.question_count), coding };

  const { data, error } = await supabase
    .from("interviews")
    .insert({
      user_id: user.id,
      analysis_id: input.analysis_id ?? null,
      role: input.role,
      company: input.company || null,
      job_description: input.job_description || null,
      experience_level: input.experience_level,
      interview_type: input.interview_type,
      difficulty: input.difficulty,
      include_coding: input.include_coding && !!coding,
      plan: fullPlan,
    })
    .select("id")
    .single();
  if (error) throw error;

  return NextResponse.json({ id: data.id });
});
