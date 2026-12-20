import type { AboutEntry, AboutEntryKind } from "@/lib/types";
import type { AboutEntryInput } from "@/lib/admin/types";

/** Per kind, per account. Mirrors the trigger in migration 0012. */
export const MAX_ABOUT_ENTRIES_PER_KIND = 10;

export const MIN_YEAR = 1950;

const LIMITS = { title: 120, organization: 120, location: 80, description: 600 } as const;

export type ValidatedEntry = {
  kind: AboutEntryKind;
  title: string;
  organization: string;
  location: string;
  start_year: number;
  end_year: number | null;
  is_current: boolean;
  description: string;
  published: boolean;
};

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function parseYear(raw: string): number | null {
  if (!/^\d{4}$/.test(raw)) return null;
  return Number(raw);
}

/**
 * Checks and normalises an entry on the server (the form mirrors it for
 * immediate messages). `now` is injectable so tests do not depend on the clock.
 */
export function validateAboutEntry(
  input: AboutEntryInput,
  now: Date = new Date(),
): { ok: true; value: ValidatedEntry } | { ok: false; error: string } {
  const maxYear = now.getUTCFullYear() + 1; // allow a course that starts next year
  const kind: AboutEntryKind | null =
    input?.kind === "experience" || input?.kind === "education" ? input.kind : null;
  if (!kind) return { ok: false, error: "Choose experience or education." };

  const title = str(input.title);
  if (!title) {
    return { ok: false, error: kind === "education" ? "Add the degree or programme." : "Add your role." };
  }

  for (const key of ["title", "organization", "location", "description"] as const) {
    if (str(input[key]).length > LIMITS[key]) {
      return { ok: false, error: `That text is too long (at most ${LIMITS[key]} characters).` };
    }
  }

  const start = parseYear(str(input.startYear));
  if (start === null || start < MIN_YEAR || start > maxYear) {
    return { ok: false, error: `The start year must be a four-digit year between ${MIN_YEAR} and ${maxYear}.` };
  }

  const current = input.current === true;
  let end: number | null = null;
  if (!current) {
    const rawEnd = str(input.endYear);
    if (rawEnd !== "") {
      end = parseYear(rawEnd);
      if (end === null || end < MIN_YEAR || end > maxYear) {
        return { ok: false, error: `The end year must be a four-digit year between ${MIN_YEAR} and ${maxYear}.` };
      }
      if (end < start) return { ok: false, error: "The end year cannot be before the start year." };
    }
  }

  return {
    ok: true,
    value: {
      kind,
      title,
      organization: str(input.organization),
      location: str(input.location),
      start_year: start,
      end_year: end,
      is_current: current,
      description: str(input.description),
      published: input.published === true,
    },
  };
}

/** "2021 - Present", "2018 - 2022", or just "2020". */
export function formatPeriod(e: Pick<AboutEntry, "startYear" | "endYear" | "current">): string {
  if (e.current) return `${e.startYear} - Present`;
  if (e.endYear !== null && e.endYear !== e.startYear) return `${e.startYear} - ${e.endYear}`;
  return String(e.startYear);
}

/**
 * Newest first: ongoing entries on top, then by end year, then start year.
 * Reverse-chronological is what a reader scanning a CV expects.
 */
export function sortEntries<T extends Pick<AboutEntry, "startYear" | "endYear" | "current">>(entries: T[]): T[] {
  const end = (e: T) => (e.current ? Number.POSITIVE_INFINITY : (e.endYear ?? e.startYear));
  return [...entries].sort((a, b) => end(b) - end(a) || b.startYear - a.startYear);
}

/** Section 2 appears only when the owner has published something in it. */
export function splitPublishedEntries(entries: AboutEntry[]): {
  experience: AboutEntry[];
  education: AboutEntry[];
  any: boolean;
} {
  const pub = entries.filter((e) => e.published);
  const experience = sortEntries(pub.filter((e) => e.kind === "experience"));
  const education = sortEntries(pub.filter((e) => e.kind === "education"));
  return { experience, education, any: experience.length + education.length > 0 };
}
