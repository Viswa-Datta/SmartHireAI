import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/misc";
import { loadInterview, loadTurns } from "@/lib/interview-data";
import { getSession } from "@/lib/supabase/server";
import { InterviewRoom } from "./interview-room";

export const metadata: Metadata = { title: "Live interview" };

export default function Page({ params, searchParams }: PageProps<"/interviews/[id]/live">) {
  return (
    <Suspense
      fallback={
        <div className="p-8 max-w-5xl mx-auto w-full">
          <Skeleton className="h-10 w-80 mb-8" />
          <Skeleton className="h-96" />
        </div>
      }
    >
      <Room params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Room({
  params,
  searchParams,
}: {
  params: PageProps<"/interviews/[id]/live">["params"];
  searchParams: PageProps<"/interviews/[id]/live">["searchParams"];
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { supabase, user } = await getSession();
  if (!user) redirect(`/login?next=/interviews/${id}`);
  const interview = await loadInterview(supabase, id);
  if (!interview) notFound();
  if (interview.status === "completed") redirect(`/interviews/${id}/report`);
  const turns = await loadTurns(supabase, id);

  return (
    <InterviewRoom
      interview={{
        id: interview.id,
        role: interview.role,
        company: interview.company,
        interviewerName: interview.plan.interviewer_name,
        totalQuestions: interview.plan.questions.length,
        includeCoding: interview.include_coding,
      }}
      initialTurns={turns.map(({ id, speaker, content, question_index, is_follow_up }) => ({
        id,
        speaker,
        content,
        question_index,
        is_follow_up,
      }))}
      presence={sp.presence === "1"}
    />
  );
}
