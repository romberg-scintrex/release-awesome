import Link from "next/link";
import { PLATFORM_FOOTER_LINKS, platformCopyright } from "@/lib/platform";

/**
 * Footer for platform pages. Takes no props: its content is the platform config
 * in src/lib/platform.ts. The owner `Footer` falls back to the operator's own
 * settings when it has no profile, so it must never stand in for this.
 */
export function PlatformFooter() {
  return (
    <footer className="w-full shrink-0 border-t border-black/10 dark:border-white/10">
      <div className="container flex flex-col items-center justify-between gap-2 py-3 text-xs sm:gap-3 sm:py-4 sm:text-sm text-ink-500 dark:text-ink-300 sm:flex-row">
        <p>{platformCopyright(new Date().getFullYear())}</p>
        <nav aria-label="Platform" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 sm:gap-x-5">
          {PLATFORM_FOOTER_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-ink-900 dark:hover:text-white">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
