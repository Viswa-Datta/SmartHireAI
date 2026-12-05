import { LogOut } from "lucide-react";
import { getSession } from "@/lib/supabase/server";

export async function UserMenu() {
  const { supabase, user } = await getSession();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  const name = profile?.full_name || user.email?.split("@")[0] || "You";

  return (
    <div className="flex items-center gap-3">
      <div
        aria-hidden
        className="size-8 shrink-0 rounded-full bg-marker text-ink grid place-items-center text-sm font-semibold"
      >
        {name.charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium truncate">{name}</div>
        <div className="text-xs text-muted truncate">{user.email}</div>
      </div>
      <form action="/auth/signout" method="post">
        <button
          type="submit"
          className="p-2 rounded-control text-muted hover:text-ink hover:bg-ink/5"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );
}
