/**
 * Release log for the WHOLE PROJECT, served at /releases and
 * /releases/tag/:version. It is the platform's own history of what was tagged
 * and shipped to production - never per tenant, and tenants cannot edit it.
 *
 * Add an entry ONLY for a change that is live in production - this is the
 * public record of what shipped, not a roadmap. Newest first. `version` is
 * "v<major>.<minor>"; `date` is the production deploy date (YYYY-MM-DD).
 */
export interface Release {
  version: string;
  date: string;
  title: string;
  changes: string[];
}

export const RELEASES: Release[] = [
  {
    version: "v1.0",
    date: "2026-12-20",
    title: "Security hardening",
    changes: [
      "Closed write access to legacy site settings and posts for signed-in users.",
      "Protected profile identity fields (id, username, status) from self-edit.",
      "Added platform pages: Terms, Privacy, Contact the administrator (with topic selection) and this release log.",
      "Reserved the `releases` username so it cannot shadow the release pages.",
      "Platform pages now fit one screen with the footer always visible, on desktop and mobile.",
      "Separated the footers: one platform footer for platform pages, and each portfolio's footer now shows only that owner's own details.",
      "Portfolio footer links are validated, so a stored javascript: or malformed link is no longer rendered.",
    ],
  },
];

const VERSION_RE = /^v\d+(\.\d+)*$/;

export function isVersionTag(value: string): boolean {
  return VERSION_RE.test(value);
}

export function getRelease(version: string): Release | undefined {
  return RELEASES.find((r) => r.version === version);
}

/** "v1.0 - 20 December 2026" */
export function releaseHeading(r: Release): string {
  const [y, m, d] = r.date.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${r.version} - ${date}`;
}
