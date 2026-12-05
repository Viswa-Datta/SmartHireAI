"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { Panel } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/client";

export function SettingsForm({
  userId,
  email,
  initial,
}: {
  userId: string;
  email: string;
  initial: { full_name: string; target_role: string; show_on_leaderboard: boolean };
}) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await createClient()
      .from("profiles")
      .update({
        full_name: form.full_name.trim() || null,
        target_role: form.target_role.trim() || null,
        show_on_leaderboard: form.show_on_leaderboard,
      })
      .eq("id", userId);
    setBusy(false);
    if (error) return toast.error("Couldn't save your settings. Try again.");
    toast.success("Settings saved");
    router.refresh();
  }

  return (
    <form onSubmit={save} className="max-w-xl">
      <Panel className="p-6 flex flex-col gap-5">
        <Field label="Email">
          <Input value={email} disabled />
        </Field>
        <Field label="Name" htmlFor="full_name" hint="Shown on the leaderboard.">
          <Input id="full_name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        </Field>
        <Field label="Target role" htmlFor="target_role">
          <Input
            id="target_role"
            value={form.target_role}
            placeholder="Software Engineer"
            onChange={(e) => setForm({ ...form, target_role: e.target.value })}
          />
        </Field>
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            className="mt-1 size-4 accent-[var(--color-accent)]"
            checked={form.show_on_leaderboard}
            onChange={(e) => setForm({ ...form, show_on_leaderboard: e.target.checked })}
          />
          <span>
            <span className="block text-sm font-medium">Show me on the leaderboard</span>
            <span className="block text-[0.8125rem] text-muted">Only your name and scores are shown, never your answers.</span>
          </span>
        </label>
        <div className="flex justify-end">
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save settings"}
          </Button>
        </div>
      </Panel>
    </form>
  );
}
