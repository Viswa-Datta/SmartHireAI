import { z } from "zod";

/* ---------- Resume + job description analysis ---------- */
export const resumeAnalysisSchema = z.object({
  candidate_name: z.string().describe("Candidate's name from the resume, or empty string"),
  resume_summary: z
    .string()
    .describe("Plain-text factual summary of the resume: roles, years, notable projects with specifics, skills. Under 250 words."),
  headline: z.string().describe("One-line professional summary of the candidate"),
  match_score: z.number().int().min(0).max(100).describe("How well the resume fits the job, 0-100"),
  verdict: z.string().describe("Two sentences: overall fit and the single biggest factor"),
  matched_skills: z.array(z.string()).describe("Skills required by the job that the resume shows"),
  missing_skills: z
    .array(
      z.object({
        skill: z.string(),
        importance: z.enum(["critical", "important", "nice_to_have"]),
        how_to_close: z.string().describe("A concrete way to learn or demonstrate it"),
      }),
    )
    .describe("Skills the job asks for that the resume does not show"),
  section_scores: z.object({
    skills: z.number().int().min(0).max(100),
    experience: z.number().int().min(0).max(100),
    education: z.number().int().min(0).max(100),
    keywords: z.number().int().min(0).max(100),
  }),
  resume_improvements: z
    .array(
      z.object({
        original: z.string().describe("A weak bullet or phrase from the resume, quoted"),
        improved: z.string().describe("A rewritten version tailored to the job"),
      }),
    )
    .describe("3 to 5 rewrites of weak resume lines"),
  likely_questions: z.array(z.string()).describe("5 questions an interviewer would probably ask this candidate for this job"),
});
export type ResumeAnalysis = z.infer<typeof resumeAnalysisSchema>;

/* ---------- Interview plan ---------- */
export const planQuestionSchema = z.object({
  text: z.string().describe("The question exactly as the interviewer will say it aloud"),
  kind: z.enum(["technical", "behavioral", "situational"]),
  skill: z.string().describe("The single skill this question tests, 1-3 words"),
  ideal_points: z.array(z.string()).describe("3-5 points a strong answer would cover"),
});
export type PlanQuestion = z.infer<typeof planQuestionSchema>;

export const codingChallengeSchema = z.object({
  title: z.string(),
  prompt: z.string().describe("Problem statement in plain text, 3-8 sentences"),
  examples: z.array(z.object({ input: z.string(), output: z.string(), explanation: z.string() })),
  constraints: z.array(z.string()),
  function_name: z.string().describe("camelCase function name the candidate must implement"),
  starter_javascript: z.string().describe("JavaScript starter code with an empty function body"),
  starter_python: z.string().describe("Python starter code with an empty function body"),
  tests: z
    .array(z.object({ args_json: z.string().describe("JSON array of arguments"), expected_json: z.string().describe("JSON of the expected return value") }))
    .describe("4-6 test cases used to run JavaScript solutions"),
});
export type CodingChallenge = z.infer<typeof codingChallengeSchema>;

export const interviewPlanSchema = z.object({
  interviewer_name: z.string().describe("A first name for the AI interviewer"),
  opening: z.string().describe("A warm 2-sentence greeting that introduces the interviewer and the format"),
  focus_areas: z.array(z.string()).describe("3-5 areas this interview focuses on"),
  questions: z.array(planQuestionSchema),
});
export type InterviewPlan = z.infer<typeof interviewPlanSchema> & { coding?: CodingChallenge };

/* ---------- A single turn ---------- */
export const turnResultSchema = z.object({
  evaluation: z.object({
    score: z.number().int().min(0).max(10),
    feedback: z.string().describe("Two or three sentences of specific feedback for the candidate"),
    covered_points: z.array(z.string()),
    missed_points: z.array(z.string()),
    communication: z.number().int().min(0).max(10).describe("Clarity and structure of the spoken answer"),
  }),
  action: z.enum(["follow_up", "next_question"]).describe("follow_up only if the answer is vague, incomplete, or invites a natural deeper question"),
  interviewer_reply: z
    .string()
    .describe("What the interviewer says next, spoken aloud: a brief natural acknowledgement, then the follow-up question if action is follow_up. Under 60 words. Never reveal the score."),
});
export type TurnResult = z.infer<typeof turnResultSchema>;

/* ---------- Coding review ---------- */
export const codingReviewSchema = z.object({
  score: z.number().int().min(0).max(100),
  correctness: z.string(),
  time_complexity: z.string(),
  space_complexity: z.string(),
  code_quality: z.string(),
  issues: z.array(z.string()),
  suggestions: z.array(z.string()),
});
export type CodingReview = z.infer<typeof codingReviewSchema>;

/* ---------- Strict per-question grade (written when the interview is finished) ---------- */
export const questionGradeSchema = z.object({
  score: z.number().int().min(0).max(10).describe("Strict rubric score, 0-10"),
  answered_the_question: z.boolean().describe("False if the answer was about something other than what was asked"),
  verdict: z.string().describe("One or two blunt sentences: would this answer pass at the stated level, and why not"),
  evidence: z
    .array(z.object({ quote: z.string().describe("Exact words from the candidate, under 20 words"), problem: z.string() }))
    .describe("Every weakness tied to a direct quote from the candidate's answer"),
  covered_points: z.array(z.string()),
  missed_points: z.array(z.string()),
  delivery_issues: z
    .array(z.string())
    .describe("Structure and delivery problems: no STAR structure, unfinished sentences, rambling, vague 'we' instead of 'I', no numbers. Not speech-to-text errors."),
  model_answer: z
    .string()
    .describe("How a strong candidate at this level would answer, in first person, 4-6 sentences, using the candidate's own background where possible"),
});
export type QuestionGrade = z.infer<typeof questionGradeSchema>;

/* ---------- Final report: the AI writes this part ---------- */
export const finalReportSchema = z.object({
  headline: z.string().describe("One blunt sentence a hiring manager would write about this performance"),
  skill_scores: z.object({
    technical: z.number().int().min(0).max(100),
    communication: z.number().int().min(0).max(100),
    problem_solving: z.number().int().min(0).max(100),
    role_fit: z.number().int().min(0).max(100),
    confidence: z.number().int().min(0).max(100),
  }),
  strengths: z
    .array(z.string())
    .describe("Only strengths proven by something the candidate actually said. Empty array if none. Never praise effort or willingness."),
  improvements: z.array(
    z.object({
      area: z.string(),
      evidence: z.string().describe("What in the transcript shows this problem, quoted or closely paraphrased"),
      advice: z.string().describe("A specific fix, not generic advice"),
    }),
  ),
  red_flags: z.array(z.string()).describe("Things that would get a candidate rejected in a real loop. Empty if none."),
  practice_plan: z.array(z.string()).describe("4-6 concrete practice steps for the next week, tied to the problems found"),
});

export type Recommendation = "strong_hire" | "hire" | "lean_hire" | "lean_no_hire" | "no_hire";

/** What's stored on the interview: the AI's debrief plus scores computed on the server. */
export type FinalReport = z.infer<typeof finalReportSchema> & {
  overall_score: number;
  recommendation: Recommendation;
  answered_count?: number;
  total_questions?: number;
  /** Strict grade per main question, indexed by question number; null when not answered. */
  question_grades?: (QuestionGrade | null)[];
  grading?: "strict";
};

export type SkillScores = FinalReport["skill_scores"];

export const SKILL_LABELS: Record<keyof SkillScores, string> = {
  technical: "Technical depth",
  communication: "Communication",
  problem_solving: "Problem solving",
  role_fit: "Role fit",
  confidence: "Confidence",
};

export const RECOMMENDATION_LABELS: Record<Recommendation, string> = {
  strong_hire: "Strong hire",
  hire: "Hire",
  lean_hire: "Leaning hire",
  lean_no_hire: "Leaning no hire",
  no_hire: "Not ready yet",
};
