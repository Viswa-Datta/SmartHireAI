import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader, PageSkeleton, Panel, ScoreMeter, Tag } from "@/components/ui/misc";
import type { ResumeAnalysis } from "@/lib/schemas";
import { getSession } from "@/lib/supabase/server";
import { bandText, cn, formatDate, scoreBand } from "@/lib/utils";

export const metadata: Metadata = { title: "Resume match" };

export default function Page({ params }: PageProps<"/resume/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AnalysisView params={params} />
    </Suspense>
  );
}

const importanceTone = { critical: "weak", important: "marker", nice_to_have: "neutral" } as const;
const importanceLabel = { critical: "Critical", important: "Important", nice_to_have: "Nice to have" };

async function AnalysisView({ params }: { params: PageProps<"/resume/[id]">["params"] }) {
  const { id } = await params;
  const { supabase } = await getSession();
  const { data } = await supabase.from("resume_analyses").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const r = data.result as ResumeAnalysis;
  const band = scoreBand(r.match_score);

  return (
    <>
      <PageHeader
        title={`${data.job_title}${data.company ? ` at ${data.company}` : ""}`}
        description={`Resume match from ${formatDate(data.created_at)}${data.file_name ? `, ${data.file_name}` : ""}`}
        actions={
          <ButtonLink href={`/interviews/new?analysis=${data.id}`}>Practice an interview for this job</ButtonLink>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <Panel className="p-6">
          <div className="text-sm text-muted">Match score</div>
          <div className={cn("text-6xl font-semibold tabular-nums tracking-tight mt-1", bandText[band])}>{r.match_score}</div>
          <p className="mt-4 text-[0.9375rem] leading-relaxed">{r.verdict}</p>
          <div className="mt-6 flex flex-col gap-4">
            <ScoreMeter label="Skills" score={r.section_scores.skills} />
            <ScoreMeter label="Experience" score={r.section_scores.experience} />
            <ScoreMeter label="Education" score={r.section_scores.education} />
            <ScoreMeter label="Keywords" score={r.section_scores.keywords} />
          </div>
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel className="p-6">
            <h2 className="font-semibold">Skills the posting asks for</h2>
            <div className="mt-4 grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="text-sm text-muted mb-2">Shown on your resume</h3>
                <div className="flex flex-wrap gap-1.5">
                  {r.matched_skills.length ? r.matched_skills.map((s) => <Tag key={s} tone="accent">{s}</Tag>) : <p className="text-sm text-muted">None found.</p>}
                </div>
              </div>
              <div>
                <h3 className="text-sm text-muted mb-2">Missing</h3>
                {r.missing_skills.length ? (
                  <ul className="flex flex-col gap-3">
                    {r.missing_skills.map((m) => (
                      <li key={m.skill}>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[0.9375rem]">{m.skill}</span>
                          <Tag tone={importanceTone[m.importance]}>{importanceLabel[m.importance]}</Tag>
                        </div>
                        <p className="text-sm text-muted mt-0.5">{m.how_to_close}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted">Nothing important is missing.</p>
                )}
              </div>
            </div>
          </Panel>

          {r.resume_improvements.length > 0 && (
            <Panel className="p-6">
              <h2 className="font-semibold">Lines to rewrite</h2>
              <ul className="mt-4 divide-y divide-line">
                {r.resume_improvements.map((imp, i) => (
                  <li key={i} className="py-4 first:pt-0 last:pb-0 grid gap-2 md:grid-cols-2 md:gap-6 transcript text-base">
                    <p className="text-muted line-through decoration-weak/50">{imp.original}</p>
                    <p>
                      <span className="marker">{imp.improved}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel className="p-6">
            <h2 className="font-semibold">Questions you’ll probably get</h2>
            <ul className="mt-3 flex flex-col gap-2.5 transcript text-base list-disc pl-5 marker:text-muted">
              {r.likely_questions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
            <ButtonLink href={`/interviews/new?analysis=${data.id}`} variant="secondary" className="mt-5">
              Practice these out loud
            </ButtonLink>
          </Panel>
        </div>
      </div>
    </>
  );
}
