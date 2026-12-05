"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, FileSearch, LayoutGrid, MessagesSquare, Settings, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
  { href: "/resume", label: "Resume match", icon: FileSearch },
  { href: "/interviews", label: "Interviews", icon: MessagesSquare },
  { href: "/analytics", label: "Progress", icon: BarChart3 },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/settings", label: "Settings", icon: Settings },
];

type Orientation = "vertical" | "horizontal";

/** usePathname is request data, so the active state streams in behind Suspense. */
export function AppNav({ orientation = "vertical" }: { orientation?: Orientation }) {
  return (
    <Suspense fallback={<NavLinks orientation={orientation} pathname={null} />}>
      <ActiveNav orientation={orientation} />
    </Suspense>
  );
}

function ActiveNav({ orientation }: { orientation: Orientation }) {
  return <NavLinks orientation={orientation} pathname={usePathname()} />;
}

function NavLinks({ orientation, pathname }: { orientation: Orientation; pathname: string | null }) {
  return (
    <nav
      aria-label="Main"
      className={cn(orientation === "vertical" ? "flex flex-col gap-0.5" : "flex gap-1 overflow-x-auto -mx-1 px-1")}
    >
      {items.map(({ href, label, icon: Icon }) => {
        const active = !!pathname && (pathname === href || pathname.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-control px-3 py-2 text-[0.9375rem] transition-colors whitespace-nowrap",
              active ? "bg-ink text-white" : "text-ink-soft hover:bg-ink/5",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
