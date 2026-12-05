import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, PageSkeleton, Panel, Tag } from "@/components/ui/misc";
import { getSession } from "@/lib/supabase/server";
import type { InterviewRow } from "@/lib/types";
import { titleCase } from "@/lib/utils";
import { DeleteInterview } from "./delete-interview";
import { Lobby } from "./lobby";

export const metadata: Metadata = { title: "Interview" };

export default function Page({ params }: PageProps<"/interviews/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Overview params={params} />
    </Suspense>
  );
}

async function Overview({ params }: { params: PageProps<"/interviews/[id]">["params"] }) {
  const { id } = await params;
  const { supabase } = await getSession();
  const { data } = await supabase.from("interviews").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const interview = data as InterviewRow;
  if (interview.status === "completed") redirect(`/interviews/${id}/report`);

  const plan = interview.plan;
  return (
    <>
      <PageHeader
        title={`${interview.role}${interview.company ? ` at ${interview.company}` : ""}`}
        description={`${titleCase(interview.interview_type)} interview, ${interview.difficulty} difficulty, ${plan.questions.length} questions${interview.include_coding ? " and a coding round" : ""}.`}
        actions={<DeleteInterview id={interview.id} />}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] items-start">
        <Lobby interviewId={interview.id} inProgress={interview.status === "in_progress"} interviewerName={plan.interviewer_name} />

        <Panel className="p-6">
          <h2 className="font-semibold">What {plan.interviewer_name} will focus on</h2>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {plan.focus_areas.map((f) => (
              <Tag key={f}>{f}</Tag>
            ))}
          </div>
          <h3 className="font-semibold mt-6">Before you start</h3>
          <ul className="mt-2 text-sm text-ink-soft flex flex-col gap-2 list-disc pl-4">
            <li>Find a quiet room. Each question is read aloud, and you answer by speaking.</li>
            <li>Think out loud. Partial reasoning earns credit; silence doesn’t.</li>
            <li>If an answer is thin, expect one follow-up question.</li>
            <li>You can type an answer instead of speaking at any time.</li>
            {interview.include_coding && <li>The coding round comes after the spoken questions.</li>}
          </ul>
        </Panel>
      </div>
    </>
  );
}
