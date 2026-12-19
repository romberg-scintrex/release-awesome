import { PLATFORM } from "@/lib/utils";

/**
 * Everything the platform footer shows, in one place.
 *
 * Platform data only: no tenant fields and no `site_settings`. Each `href` must
 * be a root static segment; src/lib/platform.test.ts fails otherwise, so a
 * renamed or removed route cannot leave a dead link. The consent text on the
 * registration form links to the same list.
 */
export const PLATFORM_FOOTER_LINKS = [
  { label: "Terms", href: "/terms" },
  { label: "Privacy", href: "/privacy" },
  { label: "Releases", href: "/releases" },
  { label: "Contact", href: "/contact" },
] as const;

export function platformCopyright(year: number): string {
  return `© ${year} ${PLATFORM.name}`;
}
