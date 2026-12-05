import type {
  CodingReview,
  FinalReport,
  InterviewPlan,
  ResumeAnalysis,
  SkillScores,
  TurnResult,
} from "./schemas";

export type InterviewType = "technical" | "behavioral" | "mixed";
export type Difficulty = "easy" | "medium" | "hard";
export type InterviewStatus = "ready" | "in_progress" | "completed";

export interface ResumeAnalysisRow {
  id: string;
  user_id: string;
  file_name: string | null;
  resume_text: string;
  job_title: string;
  company: string | null;
  job_description: string;
  match_score: number | null;
  result: ResumeAnalysis;
  created_at: string;
}

export interface InterviewRow {
  id: string;
  user_id: string;
  analysis_id: string | null;
  role: string;
  company: string | null;
  job_description: string | null;
  experience_level: string;
  interview_type: InterviewType;
  difficulty: Difficulty;
  include_coding: boolean;
  plan: InterviewPlan;
  status: InterviewStatus;
  overall_score: number | null;
  skill_scores: SkillScores | null;
  summary: FinalReport | null;
  integrity_score: number | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface TurnRow {
  id: string;
  interview_id: string;
  seq: number;
  speaker: "interviewer" | "candidate";
  content: string;
  question_index: number;
  is_follow_up: boolean;
  evaluation: TurnResult["evaluation"] | null;
  created_at: string;
}

export interface CodingSubmissionRow {
  id: string;
  interview_id: string;
  language: string;
  code: string;
  score: number | null;
  review: CodingReview | null;
  created_at: string;
}

export type ProctorKind = "tab_hidden" | "fullscreen_exit" | "no_face" | "multiple_faces" | "paste";

export const PROCTOR_LABELS: Record<ProctorKind, string> = {
  tab_hidden: "Left the interview tab",
  fullscreen_exit: "Exited fullscreen",
  no_face: "No face in view",
  multiple_faces: "More than one face in view",
  paste: "Pasted text",
};

export interface ProctorEventRow {
  id: string;
  interview_id: string;
  kind: ProctorKind;
  detail: string | null;
  created_at: string;
}

export interface LeaderboardRow {
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  avg_score: number;
  best_score: number;
  interviews_completed: number;
}

export const EXPERIENCE_LEVELS = [
  { value: "intern", label: "Intern / student" },
  { value: "junior", label: "Junior (0–2 years)" },
  { value: "mid", label: "Mid-level (2–5 years)" },
  { value: "senior", label: "Senior (5–8 years)" },
  { value: "staff", label: "Staff / lead (8+ years)" },
] as const;
