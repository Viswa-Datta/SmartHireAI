import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, PageSkeleton } from "@/components/ui/misc";
import { getSession } from "@/lib/supabase/server";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Your name, target role, and leaderboard visibility." />
      <Suspense fallback={<PageSkeleton />}>
        <Loader />
      </Suspense>
    </>
  );
}

async function Loader() {
  const { supabase, user } = await getSession();
  const { data } = await supabase
    .from("profiles")
    .select("full_name, target_role, show_on_leaderboard")
    .eq("id", user!.id)
    .maybeSingle();
  return (
    <SettingsForm
      userId={user!.id}
      email={user!.email ?? ""}
      initial={{
        full_name: data?.full_name ?? "",
        target_role: data?.target_role ?? "",
        show_on_leaderboard: data?.show_on_leaderboard ?? true,
      }}
    />
  );
}
