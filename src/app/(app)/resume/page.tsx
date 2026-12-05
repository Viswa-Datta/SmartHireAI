import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader, Panel, Skeleton } from "@/components/ui/misc";
import { getSession } from "@/lib/supabase/server";
import { bandText, cn, formatDate, scoreBand } from "@/lib/utils";
import { ResumeForm } from "./resume-form";

export const metadata: Metadata = { title: "Resume match" };

export default function ResumePage() {
  return (
    <>
      <PageHeader
        title="Resume match"
        description="See how your resume reads against a specific job, what's missing, and which lines to rewrite."
      />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <ResumeForm />
        <div>
          <h2 className="font-semibold mb-3">Past matches</h2>
          <Suspense fallback={<Skeleton className="h-48" />}>
            <PastAnalyses />
          </Suspense>
        </div>
      </div>
    </>
  );
}

async function PastAnalyses() {
  const { supabase } = await getSession();
  const { data } = await supabase
    .from("resume_analyses")
    .select("id, job_title, company, match_score, created_at")
    .order("created_at", { ascending: false })
    .limit(12);

  if (!data?.length) {
    return <p className="text-sm text-muted">Your matches will appear here.</p>;
  }
  return (
    <Panel className="divide-y divide-line">
      {data.map((a) => (
        <Link key={a.id} href={`/resume/${a.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-paper">
          <span className={cn("text-lg font-semibold tabular-nums w-10", bandText[scoreBand(a.match_score)])}>
            {a.match_score ?? "—"}
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-medium truncate">{a.job_title}</span>
            <span className="block text-xs text-muted truncate">
              {a.company ? `${a.company}, ` : ""}
              {formatDate(a.created_at)}
            </span>
          </span>
        </Link>
      ))}
    </Panel>
  );
}
