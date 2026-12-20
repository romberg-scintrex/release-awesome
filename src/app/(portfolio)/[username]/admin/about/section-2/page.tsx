import Link from "next/link";
import { Plus, Pencil, Briefcase, GraduationCap } from "lucide-react";
import { getListAboutEntries } from "@/lib/admin/queries";
import { MAX_ABOUT_ENTRIES_PER_KIND, formatPeriod, sortEntries } from "@/lib/admin/about-entry";
import { adminPath } from "@/lib/admin/paths";
import type { AboutEntry, AboutEntryKind } from "@/lib/types";
import { AboutEntryRowActions } from "@/components/Fragments/AboutEntryRowActions";
import { AboutGuide } from "@/components/Fragments/AboutGuide";
import { AboutTabs } from "@/components/Fragments/AboutTabs";
import { HelpTip } from "@/components/Elements/HelpTip";

export const dynamic = "force-dynamic";

const GROUPS: { kind: AboutEntryKind; heading: string; empty: string; Icon: typeof Briefcase; add: string }[] = [
  { kind: "experience", heading: "Experience", empty: "No work experience yet.", Icon: Briefcase, add: "Add experience" },
  { kind: "education", heading: "Education", empty: "No education yet.", Icon: GraduationCap, add: "Add education" },
];

export default async function AdminAboutSection2({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const all = await getListAboutEntries();
  const published = all.filter((e) => e.published).length;

  return (
    <div>
      <header>
        <h1 className="font-display text-2xl font-semibold tracking-tight">About · Experience &amp; education</h1>
        <p className="mt-1 text-sm text-ink-400">
          Section 2 of your About page. It shows below your story as soon as one entry is published
          {" "}
          <HelpTip label="When is section 2 shown?">
            Nothing to switch on. With no published entry the whole section is left out, so an empty
            heading never appears on your page.
          </HelpTip>
          . {published} published.
        </p>
      </header>

      <AboutTabs username={username} active={2} />
      <AboutGuide section={2} defaultOpen={all.length === 0} />

      <div className="mt-8 space-y-10">
        {GROUPS.map(({ kind, heading, empty, Icon, add }) => {
          const rows = sortEntries(all.filter((e) => e.kind === kind));
          const full = rows.length >= MAX_ABOUT_ENTRIES_PER_KIND;
          return (
            <section key={kind} aria-labelledby={`g-${kind}`}>
              <div className="flex items-center justify-between gap-3">
                <h2 id={`g-${kind}`} className="flex items-center gap-2 font-display text-lg font-semibold">
                  <Icon size={18} aria-hidden />
                  {heading}
                  <span className="text-sm font-normal text-ink-400">
                    {rows.length} of {MAX_ABOUT_ENTRIES_PER_KIND}
                  </span>
                </h2>
                {!full && (
                  <Link
                    href={`${adminPath(username, "/about/section-2/new")}?kind=${kind}`}
                    data-tour={kind === "experience" ? "new-item" : undefined}
                    className="inline-flex items-center gap-2 rounded-full bg-ink-950 px-4 py-2 text-sm font-medium text-white transition-transform hover:-translate-y-0.5 dark:bg-white dark:text-ink-950"
                  >
                    <Plus size={16} />
                    {add}
                  </Link>
                )}
              </div>

              {rows.length === 0 ? (
                <div className="mt-3 rounded-2xl border border-dashed border-black/15 p-8 text-center text-sm text-ink-400 dark:border-white/15">
                  {empty}
                </div>
              ) : (
                <ul className="mt-3 space-y-3">
                  {rows.map((e) => (
                    <EntryRow key={e.id} e={e} username={username} />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function EntryRow({ e, username }: { e: AboutEntry; username: string }) {
  return (
    <li className="flex items-center gap-4 rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-ink-900">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{e.title}</span>
          <span
            className={
              e.published
                ? "shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400"
                : "shrink-0 rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-400 dark:bg-white/10"
            }
          >
            {e.published ? "Published" : "Draft"}
          </span>
        </div>
        <p className="mt-0.5 truncate text-xs text-ink-400">
          {[e.organization, formatPeriod(e)].filter(Boolean).join(" · ")}
        </p>
      </div>
      <Link
        href={adminPath(username, `/about/section-2/${e.id}`)}
        data-tour="row-edit"
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/10 px-3 text-xs font-medium text-ink-600 transition-colors hover:text-ink-950 dark:border-white/10 dark:text-ink-300 dark:hover:text-white"
      >
        <Pencil size={13} />
        Edit
      </Link>
      <AboutEntryRowActions id={e.id} published={e.published} />
    </li>
  );
}
