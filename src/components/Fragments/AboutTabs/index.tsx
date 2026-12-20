import Link from "next/link";
import { adminPath } from "@/lib/admin/paths";
import { cn } from "@/lib/utils";

/**
 * Switches between the two About admin pages. The sidebar has the same two
 * links; this one sits where the owner is already looking, so a new owner who
 * has just finished section 1 sees that there is a section 2.
 */
export function AboutTabs({ username, active }: Readonly<{ username: string; active: 1 | 2 }>) {
  const tabs = [
    { n: 1 as const, href: adminPath(username, "/about"), label: "Section 1 · Your story" },
    { n: 2 as const, href: adminPath(username, "/about/section-2"), label: "Section 2 · Experience & education" },
  ];
  return (
    <nav aria-label="About sections" data-tour="about-tabs" className="mt-5 flex flex-wrap gap-2">
      {tabs.map((t) => (
        <Link
          key={t.n}
          href={t.href}
          aria-current={active === t.n ? "page" : undefined}
          className={cn(
            "rounded-full border px-4 py-1.5 text-sm transition-colors",
            active === t.n
              ? "border-transparent bg-ink-950 text-white dark:bg-white dark:text-ink-950"
              : "border-black/15 text-ink-500 hover:text-ink-950 dark:border-white/15 dark:hover:text-white",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
