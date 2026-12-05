import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Logo } from "@/components/logo";
import { Skeleton } from "@/components/ui/misc";
import { UserMenu } from "@/components/user-menu";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex-1 flex flex-col lg:flex-row">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-line bg-surface px-4 py-5 sticky top-0 h-dvh">
        <Logo href="/dashboard" className="px-3 mb-8" />
        <AppNav />
        <div className="mt-auto pt-4 border-t border-line">
          <Suspense fallback={<Skeleton className="h-9" />}>
            <UserMenu />
          </Suspense>
        </div>
      </aside>

      <header className="lg:hidden border-b border-line bg-surface px-4 pt-4 pb-2">
        <Logo href="/dashboard" className="mb-3" />
        <AppNav orientation="horizontal" />
      </header>

      <main className="flex-1 min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="max-w-6xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
