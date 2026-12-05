import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/misc";
import { loadInterview } from "@/lib/interview-data";
import { getSession } from "@/lib/supabase/server";
import type { CodingSubmissionRow } from "@/lib/types";
import { CodingRound } from "./coding-round";

export const metadata: Metadata = { title: "Coding round" };

export default function Page({ params, searchParams }: PageProps<"/interviews/[id]/coding">) {
  return (
    <Suspense fallback={<div className="p-8"><Skeleton className="h-[70vh]" /></div>}>
      <Loader params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Loader({
  params,
  searchParams,
}: {
  params: PageProps<"/interviews/[id]/coding">["params"];
  searchParams: PageProps<"/interviews/[id]/coding">["searchParams"];
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { supabase, user } = await getSession();
  if (!user) redirect(`/login?next=/interviews/${id}`);
  const interview = await loadInterview(supabase, id);
  if (!interview) notFound();
  if (interview.status === "completed") redirect(`/interviews/${id}/report`);
  if (!interview.plan.coding) redirect(`/interviews/${id}/live`);

  const { data: last } = await supabase
    .from("coding_submissions")
    .select("*")
    .eq("interview_id", id)
    .order("created_at", { ascending: false })
    .limit(1);

  return (
    <CodingRound
      interviewId={id}
      role={interview.role}
      challenge={interview.plan.coding}
      previous={(last?.[0] as CodingSubmissionRow | undefined) ?? null}
      presence={sp.presence === "1"}
    />
  );
}
