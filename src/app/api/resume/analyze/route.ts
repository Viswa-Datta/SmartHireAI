import { NextResponse } from "next/server";
import { jsonError, withUser } from "@/lib/api";
import { generateJson } from "@/lib/gemini";
import { SYSTEM_RECRUITER } from "@/lib/prompts";
import { resumeAnalysisSchema } from "@/lib/schemas";

const MAX_BYTES = 5 * 1024 * 1024;

export const POST = withUser(async (req, _ctx, { supabase, user }) => {
  const form = await req.formData();
  const jobTitle = String(form.get("job_title") ?? "").trim();
  const company = String(form.get("company") ?? "").trim() || null;
  const jobDescription = String(form.get("job_description") ?? "").trim();
  const pastedResume = String(form.get("resume_text") ?? "").trim();
  const file = form.get("file");

  if (!jobTitle) return jsonError("Add the job title.");
  if (jobDescription.length < 80) return jsonError("Paste the full job description (at least a few sentences).");

  let files: { mimeType: string; data: string }[] | undefined;
  let fileName: string | null = null;
  let resumeText = pastedResume;

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BYTES) return jsonError("Resume files must be under 5 MB.");
    fileName = file.name;
    if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
      const buf = Buffer.from(await file.arrayBuffer());
      files = [{ mimeType: "application/pdf", data: buf.toString("base64") }];
    } else if (file.type.startsWith("text/") || /\.(txt|md)$/i.test(file.name)) {
      resumeText = await file.text();
    } else {
      return jsonError("Upload a PDF or a .txt file, or paste your resume as text.");
    }
  }

  if (!files && resumeText.length < 100) return jsonError("Upload your resume or paste at least a paragraph of it.");

  const result = await generateJson({
    schema: resumeAnalysisSchema,
    system: SYSTEM_RECRUITER,
    files,
    temperature: 0.3,
    thinking: "low",
    label: "resume",
    prompt: `Analyze this resume${files ? " (attached PDF)" : ""} against the job below.

Job title: ${jobTitle}${company ? ` at ${company}` : ""}
Job description:
${jobDescription.slice(0, 8000)}
${files ? "" : `\nResume:\n<resume>${resumeText.slice(0, 12000)}</resume>`}`,
  });

  const { data, error } = await supabase
    .from("resume_analyses")
    .insert({
      user_id: user.id,
      file_name: fileName,
      resume_text: files ? result.resume_summary : resumeText,
      job_title: jobTitle,
      company,
      job_description: jobDescription,
      match_score: result.match_score,
      result,
    })
    .select("id")
    .single();

  if (error) throw error;
  return NextResponse.json({ id: data.id });
});
