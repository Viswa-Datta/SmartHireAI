import type { Metadata } from "next";
import { Suspense } from "react";
import { InterviewList } from "@/components/interview-list";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { getSession } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Interviews" };

export default function InterviewsPage() {
  return (
    <>
      <PageHeader
        title="Interviews"
        description="Every session you've set up, with its score once you finish."
        actions={<ButtonLink href="/interviews/new">New interview</ButtonLink>}
      />
      <Suspense fallback={<Skeleton className="h-72" />}>
        <List />
      </Suspense>
    </>
  );
}

async function List() {
  const { supabase } = await getSession();
  const { data } = await supabase
    .from("interviews")
    .select("id, role, company, interview_type, difficulty, status, overall_score, created_at, include_coding")
    .order("created_at", { ascending: false });

  if (!data?.length) {
    return (
      <EmptyState
        title="No interviews yet"
        body="Set up your first one. It takes a minute, and the questions are written for the role you pick."
        action={<ButtonLink href="/interviews/new">Set up an interview</ButtonLink>}
      />
    );
  }
  return <InterviewList items={data} />;
}
