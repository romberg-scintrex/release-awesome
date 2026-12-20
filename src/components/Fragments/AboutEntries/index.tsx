import { Briefcase, GraduationCap } from "lucide-react";
import { formatPeriod, splitPublishedEntries } from "@/lib/admin/about-entry";
import type { AboutEntry } from "@/lib/types";

/**
 * Section 2 of a tenant's About page: experience and education.
 *
 * Takes the tenant's entries as props and renders only the groups that have a
 * published entry - an owner with jobs but no studies gets no empty "Education"
 * heading. With nothing published it renders nothing at all. Newest first.
 * It holds no copy of its own beyond the two group names.
 */
export function AboutEntries({ entries }: Readonly<{ entries: AboutEntry[] }>) {
  const { experience, education, any } = splitPublishedEntries(entries);
  if (!any) return null;

  const groups = [
    { id: "experience", heading: "Experience", Icon: Briefcase, rows: experience },
    { id: "education", heading: "Education", Icon: GraduationCap, rows: education },
  ].filter((g) => g.rows.length > 0);

  return (
    <section
      aria-label="Experience and education"
      className="container relative z-20 border-t border-[rgb(var(--fg)/0.1)] py-16 sm:py-24"
    >
      <div className={groups.length > 1 ? "grid gap-14 lg:grid-cols-2" : "mx-auto max-w-3xl"}>
        {groups.map(({ id, heading, Icon, rows }) => (
          <div key={id}>
            <h2 className="flex items-center gap-3 font-display text-2xl font-bold tracking-tight text-[rgb(var(--fg))]">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[rgb(var(--accent)/0.5)] text-[rgb(var(--accent))]">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              {heading}
            </h2>
            <ol className="relative mt-8 space-y-8 border-l border-[rgb(var(--fg)/0.12)] pl-6">
              {rows.map((e) => (
                <li key={e.id} className="relative">
                  <span
                    aria-hidden
                    className="absolute -left-[1.9rem] top-1.5 h-2.5 w-2.5 rounded-full bg-[rgb(var(--accent))]"
                  />
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-[rgb(var(--accent))]">
                    {formatPeriod(e)}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold tracking-tight text-[rgb(var(--fg))]">{e.title}</h3>
                  {(e.organization || e.location) && (
                    <p className="mt-0.5 text-sm font-medium text-[rgb(var(--muted))]">
                      {[e.organization, e.location].filter(Boolean).join(" · ")}
                    </p>
                  )}
                  {e.description && (
                    <p className="mt-2 max-w-xl whitespace-pre-line text-sm leading-relaxed text-[rgb(var(--muted))]">
                      {e.description}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
