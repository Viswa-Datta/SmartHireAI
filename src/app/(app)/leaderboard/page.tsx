import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader, PageSkeleton, Panel } from "@/components/ui/misc";
import { getSession } from "@/lib/supabase/server";
import type { LeaderboardRow } from "@/lib/types";
import { bandText, cn, scoreBand } from "@/lib/utils";

export const metadata: Metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return (
    <>
      <PageHeader
        title="Leaderboard"
        description={
          <>
            Average interview score across everyone who opted in. You can hide yourself in{" "}
            <Link href="/settings" className="text-accent hover:underline">
              Settings
            </Link>
            .
          </>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <Board />
      </Suspense>
    </>
  );
}

async function Board() {
  const { supabase, user } = await getSession();
  const { data, error } = await supabase.rpc("get_leaderboard", { limit_count: 50 });
  const rows = (data ?? []) as LeaderboardRow[];

  if (error) {
    return <EmptyState title="Leaderboard unavailable" body="The leaderboard function isn't set up in the database yet. Run the migration in supabase/migrations." />;
  }
  if (!rows.length) {
    return (
      <EmptyState
        title="Nobody's on the board yet"
        body="Finish an interview to take the first spot."
        action={<ButtonLink href="/interviews/new">Set up an interview</ButtonLink>}
      />
    );
  }

  return (
    <Panel className="overflow-x-auto">
      <table className="w-full text-[0.9375rem]">
        <thead className="text-sm text-muted text-left">
          <tr className="border-b border-line">
            <th className="font-normal px-6 py-3 w-16">Rank</th>
            <th className="font-normal px-3 py-3">Candidate</th>
            <th className="font-normal px-3 py-3 text-right">Interviews</th>
            <th className="font-normal px-3 py-3 text-right">Best</th>
            <th className="font-normal px-6 py-3 text-right">Average</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const me = r.user_id === user?.id;
            return (
              <tr key={r.user_id} className={cn("border-b border-line last:border-0", me && "bg-marker-soft")}>
                <td className="px-6 py-3 font-serif italic text-lg text-muted">{i + 1}</td>
                <td className="px-3 py-3">
                  <span className="flex items-center gap-3">
                    <span aria-hidden className="size-8 rounded-full bg-ink/5 grid place-items-center text-sm font-semibold">
                      {r.full_name.charAt(0).toUpperCase()}
                    </span>
                    <span className="font-medium">
                      {r.full_name}
                      {me && <span className="text-muted font-normal"> (you)</span>}
                    </span>
                  </span>
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{r.interviews_completed}</td>
                <td className="px-3 py-3 text-right tabular-nums">{r.best_score}</td>
                <td className={cn("px-6 py-3 text-right font-semibold tabular-nums", bandText[scoreBand(Number(r.avg_score))])}>
                  {Number(r.avg_score).toFixed(1)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}
