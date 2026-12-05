import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, PageSkeleton } from "@/components/ui/misc";
import { getSession } from "@/lib/supabase/server";
import { NewInterviewForm, type Prefill } from "./new-interview-form";

export const metadata: Metadata = { title: "New interview" };

export default function Page({ searchParams }: PageProps<"/interviews/new">) {
  return (
    <>
      <PageHeader
        title="Set up an interview"
        description="Tell the interviewer what you're preparing for. Questions are written for this role."
      />
      <Suspense fallback={<PageSkeleton />}>
        <FormWithPrefill searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function FormWithPrefill({ searchParams }: { searchParams: PageProps<"/interviews/new">["searchParams"] }) {
  const sp = await searchParams;
  const analysisId = typeof sp.analysis === "string" ? sp.analysis : null;
  let prefill: Prefill | null = null;

  const { supabase } = await getSession();
  if (analysisId) {
    const { data } = await supabase
      .from("resume_analyses")
      .select("id, job_title, company, job_description, match_score")
      .eq("id", analysisId)
      .maybeSingle();
    if (data) prefill = data;
  }
  const { data: recent } = await supabase
    .from("resume_analyses")
    .select("id, job_title, company, job_description, match_score")
    .order("created_at", { ascending: false })
    .limit(8);

  return <NewInterviewForm prefill={prefill} analyses={recent ?? []} />;
}
