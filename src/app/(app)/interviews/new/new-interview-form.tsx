"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented, Select, Textarea } from "@/components/ui/fields";
import { Panel } from "@/components/ui/misc";
import { postJson } from "@/lib/fetcher";
import { EXPERIENCE_LEVELS, type Difficulty, type InterviewType } from "@/lib/types";

export interface Prefill {
  id: string;
  job_title: string;
  company: string | null;
  job_description: string;
  match_score: number | null;
}

export function NewInterviewForm({ prefill, analyses }: { prefill: Prefill | null; analyses: Prefill[] }) {
  const router = useRouter();
  const [analysisId, setAnalysisId] = useState(prefill?.id ?? "");
  const [role, setRole] = useState(prefill?.job_title ?? "");
  const [company, setCompany] = useState(prefill?.company ?? "");
  const [jd, setJd] = useState(prefill?.job_description ?? "");
  const [level, setLevel] = useState("mid");
  const [type, setType] = useState<InterviewType>("mixed");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [count, setCount] = useState(6);
  const [coding, setCoding] = useState(true);
  const [busy, setBusy] = useState(false);

  function linkAnalysis(id: string) {
    setAnalysisId(id);
    const a = analyses.find((x) => x.id === id);
    if (a) {
      setRole(a.job_title);
      setCompany(a.company ?? "");
      setJd(a.job_description);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { id } = await postJson<{ id: string }>("/api/interviews", {
        role,
        company: company || null,
        job_description: jd || null,
        experience_level: level,
        interview_type: type,
        difficulty,
        question_count: count,
        include_coding: coding && type !== "behavioral",
        analysis_id: analysisId || null,
      });
      router.push(`/interviews/${id}`);
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] items-start">
      <Panel className="p-6 flex flex-col gap-6">
        {analyses.length > 0 && (
          <Field
            label="Use a resume match"
            htmlFor="analysis"
            hint="Questions will reference your resume and probe the gaps it found."
          >
            <Select id="analysis" value={analysisId} onChange={(e) => linkAnalysis(e.target.value)}>
              <option value="">Don’t use a resume</option>
              {analyses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.job_title}
                  {a.company ? ` at ${a.company}` : ""} ({a.match_score ?? "–"}% match)
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Role" htmlFor="role">
            <Input id="role" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Frontend Engineer" required />
          </Field>
          <Field label="Company" htmlFor="company" hint="Optional">
            <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} />
          </Field>
        </div>

        <Field label="Job description" htmlFor="jd" hint="Optional, but questions are much more specific with it.">
          <Textarea id="jd" rows={7} value={jd} onChange={(e) => setJd(e.target.value)} />
        </Field>

        <Field label="Experience level" htmlFor="level">
          <Select id="level" value={level} onChange={(e) => setLevel(e.target.value)}>
            {EXPERIENCE_LEVELS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Interview type">
          <Segmented
            name="Interview type"
            value={type}
            onChange={setType}
            options={[
              { value: "technical", label: "Technical", hint: "Concepts and design" },
              { value: "behavioral", label: "Behavioral", hint: "Past experience" },
              { value: "mixed", label: "Mixed", hint: "Like a real loop" },
            ]}
          />
        </Field>

        <Field label="Difficulty">
          <Segmented
            name="Difficulty"
            value={difficulty}
            onChange={setDifficulty}
            options={[
              { value: "easy", label: "Warm-up" },
              { value: "medium", label: "Realistic" },
              { value: "hard", label: "Tough" },
            ]}
          />
        </Field>
      </Panel>

      <Panel className="p-6 flex flex-col gap-6 lg:sticky lg:top-8">
        <Field label={`Questions: ${count}`} htmlFor="count" hint={`About ${count * 3} minutes, plus follow-ups.`}>
          <input
            id="count"
            type="range"
            min={3}
            max={10}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="accent-[var(--color-accent)]"
          />
        </Field>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            className="mt-1 size-4 accent-[var(--color-accent)]"
            checked={coding && type !== "behavioral"}
            disabled={type === "behavioral"}
            onChange={(e) => setCoding(e.target.checked)}
          />
          <span>
            <span className="block text-sm font-medium">Include a coding round</span>
            <span className="block text-[0.8125rem] text-muted">
              {type === "behavioral" ? "Not available for behavioral interviews." : "One problem in a code editor after the spoken questions, about 20 minutes."}
            </span>
          </span>
        </label>

        <Button type="submit" size="lg" disabled={busy}>
          {busy ? "Writing your questions…" : "Create interview"}
        </Button>
        {busy && <p className="text-sm text-muted -mt-3">This takes 10 to 20 seconds.</p>}
      </Panel>
    </form>
  );
}
