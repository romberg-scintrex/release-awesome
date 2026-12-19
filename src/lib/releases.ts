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
      "Registration now requires consent to the Terms and Privacy notice, recorded with its date and version and enforced by the database.",
      "New portfolios go live as soon as they are created; the manual review step was removed, and a suspended state replaces it as an administrator takedown.",
      "Each portfolio's hero, command palette and writing section now show only that owner's own details and posts, with no fallback to another owner's name, photos, CV or links.",
      "Fixed the hero \"View work\" button pointing to a page that does not exist.",
      "Each portfolio's admin panel now lives at its owner's own address (/username/admin). Other accounts cannot open it, and old /admin links forward to your own panel.",
      "Forgot your password? Request a one-time code by email to set a new one. Changing your password or email from the Account page also needs a code sent to your inbox, and other devices are signed out after a password change.",
      "You can now permanently delete your own account from the Account page. It removes your portfolio, everything you added and your uploaded files, and asks you to type your username and enter your password first.",
      "Accounts created before consent was recorded, or when the Terms or Privacy notice change, are asked to review and accept them before using the admin panel. Until then only accepting, deleting the account, contacting the administrator and signing out are available.",
      "Shared links to a portfolio now show that owner's own name, role and picture, and never another person's: each portfolio has its own preview card, page titles no longer repeat the name, and the homepage preview describes the platform instead of one person.",
      "The admin panel now has a Guide button that walks you through the menu and the buttons on each page (adding, editing, reordering, publishing, deleting and saving). It also opens once the first time you reach your dashboard.",
      "New accounts now give their name at registration, and the dashboard shows your real counts of projects, posts, tools and testimonials with a short checklist to finish setting up your portfolio.",
      "You can now write your About page yourself, in up to three scenes, from the new About section of the admin. A portfolio's About page no longer shows any stock photo, timeline or skills that belong to someone else.",
      "Portfolios that have no name of their own or nothing published yet are now hidden from search engines, the sitemap and the homepage showcase until they do. The platform also publishes a robots.txt and a sitemap.xml.",
      "Sign-up and contact-form limits are now shared across all servers when a shared store is configured, so they can no longer be sidestepped by landing on a different server.",
      "Your Tools page now lists only tools visitors can use; tech-stack entries show in the marquee on your home page. Each item has a \"Shown as\" choice when you add or edit it.",
      "Removed the previous owner-only /about and /blog pages and the old posts and site-settings code; they are reserved names and no longer exist.",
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
