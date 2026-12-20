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
    title: "Instant portfolios, account control and a platform of its own",
    changes: [
      "Instant, private-by-default portfolios: anyone can register with recorded consent to the Terms and Privacy notice, and a portfolio goes live immediately with no manual review. An administrator can still suspend one, and portfolios with no name or nothing published are hidden from search engines, the sitemap and the homepage showcase.",
      "Every portfolio is its own: the hero, footer, About page, page titles and shared-link preview cards show only that owner's details, never another person's. Each owner's admin panel lives at /username/admin and no other account can open it. Signed-in write access to legacy site settings and posts, and to profile identity fields, was closed.",
      "Account control: reset a forgotten password with a one-time emailed code, confirm password and email changes with a code, accept updated Terms, and permanently delete your own account and uploaded files after typing your username and password.",
      "Easier to set up: a Guide button in the admin walks you through each page, new accounts give their name at signup, the dashboard shows real counts and a setup checklist, you can write your own About page in two parts - your story in up to three scenes, then your experience and education - with tooltips and tips along the way, and your Tools page lists only tools while tech-stack entries show in your home page marquee.",
      "A platform of its own: Terms, Privacy, Contact the administrator and this release log, a full-screen layout with an always-visible footer, a robots.txt and sitemap.xml, sign-up and contact limits shared across servers when a shared store is configured, and clean-up of the old owner-only /about and /blog pages and unused code and dependencies.",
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
