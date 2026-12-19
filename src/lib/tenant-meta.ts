import type { Profile } from "@/lib/types";
import { PLATFORM } from "@/lib/utils";
import { safeEmail, safeHttpUrl } from "@/lib/safe-url";

/**
 * Link-preview metadata and structured data for a tenant, built only from the
 * tenant's own `Profile` and the platform's own URL/name.
 *
 * Never from `SITE` (the operator's personal identity): a link to `/alice`
 * shared in a chat must say Alice, and must not borrow the operator's role,
 * description or image when Alice left a field empty. An empty field is omitted
 * or replaced by a neutral sentence about the platform, not by someone else's
 * words. src/__tests__/tenant-isolation.test.ts forbids `SITE` in the tenant tree.
 */

export function tenantUrl(username: string, sub = ""): string {
  return `${PLATFORM.url}/${username}${sub}`;
}

/** `Name – Role`, or just `Name` when no role is set. */
export function tenantHeadline(p: Pick<Profile, "name" | "role">): string {
  const role = p.role?.trim();
  return role ? `${p.name} – ${role}` : p.name;
}

export function tenantDescription(p: Pick<Profile, "name" | "description">): string {
  return p.description?.trim() || `${p.name}'s portfolio on ${PLATFORM.name}.`;
}

/** The tenant's own preview image, if they set a usable one. */
export function tenantImage(
  p: Pick<Profile, "heroFrontURL" | "aboutImageURL">,
): string | null {
  return safeHttpUrl(p.heroFrontURL) ?? safeHttpUrl(p.aboutImageURL);
}

/**
 * `openGraph` for a tenant page. `images` is present only when the tenant has
 * their own; otherwise it is left out so the per-tenant generated card
 * (`opengraph-image.tsx`) is used - never a shared or the operator's image.
 */
export function tenantOpenGraph(
  p: Profile,
  opts: { url: string; title: string; description: string; type?: "profile" | "article" | "website" },
) {
  const image = tenantImage(p);
  return {
    type: opts.type ?? "website",
    url: opts.url,
    title: opts.title,
    description: opts.description,
    siteName: PLATFORM.name,
    ...(image ? { images: [{ url: image }] } : {}),
  } as const;
}

/** schema.org Person. Every link and the email are validated; invalid ones are dropped. */
export function tenantPersonLd(p: Profile) {
  const url = tenantUrl(p.username);
  const email = safeEmail(p.email);
  const image = tenantImage(p);
  const role = p.role?.trim();
  const sameAs = [p.social?.github, p.social?.linkedin, p.social?.facebook, p.social?.instagram]
    .map((u) => safeHttpUrl(u))
    .filter((u): u is string => Boolean(u));

  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${url}/#person`,
    name: p.name,
    alternateName: p.shortName || undefined,
    url,
    image: image ?? undefined,
    jobTitle: role || undefined,
    description: p.description?.trim() || undefined,
    email: email ? `mailto:${email}` : undefined,
    address: p.location?.trim()
      ? { "@type": "PostalAddress", addressLocality: p.location.trim() }
      : undefined,
    alumniOf: p.university?.trim()
      ? { "@type": "CollegeOrUniversity", name: p.university.trim() }
      : undefined,
    sameAs: sameAs.length ? sameAs : undefined,
  };
}
