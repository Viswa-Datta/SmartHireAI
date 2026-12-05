import Link from "next/link";
import { Tag } from "@/components/ui/misc";
import type { InterviewRow } from "@/lib/types";
import { bandText, cn, formatDate, scoreBand, titleCase } from "@/lib/utils";

type Item = Pick<InterviewRow, "id" | "role" | "company" | "interview_type" | "difficulty" | "status" | "overall_score" | "created_at" | "include_coding">;

const statusTag = {
  ready: <Tag tone="marker">Not started</Tag>,
  in_progress: <Tag tone="accent">In progress</Tag>,
  completed: null,
};

export function InterviewList({ items }: { items: Item[] }) {
  return (
    <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
      {items.map((i) => (
        <li key={i.id}>
          <Link
            href={i.status === "completed" ? `/interviews/${i.id}/report` : `/interviews/${i.id}`}
            className="flex items-center gap-4 px-5 py-4 hover:bg-paper"
          >
            <span className={cn("w-12 text-2xl font-semibold tabular-nums", bandText[scoreBand(i.overall_score)])}>
              {i.overall_score ?? "—"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium truncate">
                {i.role}
                {i.company ? <span className="text-muted font-normal"> at {i.company}</span> : null}
              </span>
              <span className="block text-sm text-muted">
                {titleCase(i.interview_type)}, {i.difficulty}
                {i.include_coding ? ", with coding" : ""}. {formatDate(i.created_at)}
              </span>
            </span>
            {statusTag[i.status]}
          </Link>
        </li>
      ))}
    </ul>
  );
}
