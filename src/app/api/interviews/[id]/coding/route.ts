import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, withUser } from "@/lib/api";
import { generateJson } from "@/lib/gemini";
import { loadInterview } from "@/lib/interview-data";
import { SYSTEM_CODE_REVIEWER } from "@/lib/prompts";
import { codingReviewSchema } from "@/lib/schemas";

const bodySchema = z.object({
  language: z.enum(["javascript", "python"]),
  code: z.string().min(10, "Write some code before submitting.").max(20000),
  test_summary: z.string().max(4000).optional(),
});

type Ctx = { params: Promise<{ id: string }> };

export const POST = withUser<Ctx>(async (req, { params }, { supabase, user }) => {
  const { id } = await params;
  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid request.");

  const interview = await loadInterview(supabase, id);
  const challenge = interview?.plan.coding;
  if (!interview || !challenge) return jsonError("This interview has no coding round.", 404);
  if (interview.status === "completed") return jsonError("This interview is already finished.", 409);

  const { language, code, test_summary } = parsed.data;
  const review = await generateJson({
    schema: codingReviewSchema,
    system: SYSTEM_CODE_REVIEWER,
    temperature: 0.3,
    thinking: "low",
    label: "code review",
    prompt: `Problem: ${challenge.title}
${challenge.prompt}

Constraints:
${challenge.constraints.map((c) => `- ${c}`).join("\n")}

Examples:
${challenge.examples.map((e) => `Input: ${e.input} -> Output: ${e.output}`).join("\n")}

Candidate level: ${interview.experience_level}. Language: ${language}.
${test_summary ? `Automated test results (run in the browser):\n${test_summary}` : "No automated tests were run."}

<code>
${code}
</code>`,
  });

  const { error } = await supabase.from("coding_submissions").insert({
    interview_id: id,
    user_id: user.id,
    language,
    code,
    score: review.score,
    review,
  });
  if (error) throw error;

  return NextResponse.json({ review });
});
