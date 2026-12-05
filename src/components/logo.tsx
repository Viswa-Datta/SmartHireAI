import Link from "next/link";
import { cn } from "@/lib/utils";

/** Wordmark: "SmartHire" with a highlighter stroke under "Hire". `inverted` is for dark backgrounds. */
export function Logo({ href = "/", className, inverted = false }: { href?: string; className?: string; inverted?: boolean }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-baseline gap-1.5 font-semibold tracking-[-0.02em] text-[1.125rem]", inverted && "text-white", className)}
    >
      <span>
        Smart<span className={inverted ? "text-marker" : "marker px-0"}>Hire</span>
      </span>
      <span className={cn("text-xs font-medium", inverted ? "text-white/60" : "text-muted")}>AI</span>
    </Link>
  );
}
