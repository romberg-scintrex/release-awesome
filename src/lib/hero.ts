import { safeHttpUrl } from "@/lib/safe-url";
import type { BlogPost, Profile, SlideItem } from "@/lib/types";

/**
 * What a tenant's hero shows, derived from that tenant's `Profile` and nothing
 * else. Every helper returns an empty value rather than a default: an owner's
 * name, roles or images must never fill a gap in someone else's portfolio.
 */

/** "Backend Engineer / Writer" -> ["Backend Engineer", "Writer"]. At most 5. */
export function heroRoles(profile: Pick<Profile, "role">): string[] {
  return (profile.role ?? "")
    .split(/[/|·•,]/)
    .map((r) => r.trim())
    .filter(Boolean)
    .slice(0, 5);
}

/** The two marquee lines behind the desktop hero. */
export function heroMarquee(
  profile: Pick<Profile, "name" | "role" | "university" | "location" | "username">,
): { line1: string; line2: string } {
  const line1 = (profile.name || profile.username).toUpperCase();
  const line2 = [profile.role, profile.university, profile.location]
    .map((v) => (v ?? "").trim())
    .filter(Boolean)
    .join("  ")
    .toUpperCase();
  return { line1, line2: line2 || line1 };
}

/** Social links that passed validation, in display order. */
export function heroSocials(profile: Pick<Profile, "social">) {
  const s = profile.social ?? { github: "", linkedin: "", facebook: "", instagram: "" };
  return (
    [
      ["github", "GitHub", s.github],
      ["linkedin", "LinkedIn", s.linkedin],
      ["facebook", "Facebook", s.facebook],
      ["instagram", "Instagram", s.instagram],
    ] as const
  ).flatMap(([key, label, value]) => {
    const href = safeHttpUrl(value);
    return href ? [{ key, label, href }] : [];
  });
}

/** The tenant's own CV link, or null. There is no platform-wide default CV. */
export function heroCv(profile: Pick<Profile, "cvURL">): string | null {
  return safeHttpUrl(profile.cvURL);
}

/** The WebGL hero needs both layers; with fewer, a typographic hero is used. */
export function hasWebGlHero(profile: Pick<Profile, "heroBackURL" | "heroFrontURL">): boolean {
  return Boolean(safeHttpUrl(profile.heroBackURL) && safeHttpUrl(profile.heroFrontURL));
}

/** The mobile hero image, or null. */
export function heroMobileImage(profile: Pick<Profile, "heroMobileURL">): string | null {
  return safeHttpUrl(profile.heroMobileURL);
}

/** A tenant's published posts as slider slides. Empty in, empty out. */
export function blogsToSlides(username: string, blogs: BlogPost[]): SlideItem[] {
  return blogs
    .filter((b) => b.published && b.slug && b.title)
    .slice(0, 8)
    .flatMap((b) => {
      const image = safeHttpUrl(b.coverUrl);
      // The slider needs a visual; a post with no cover has nothing to show it on.
      if (!image) return [];
      return [
        {
          id: b.id,
          image,
          title: b.title,
          description: b.summary || undefined,
          href: `/${username}/blog/${b.slug}`,
          ctaLabel: "Read",
        },
      ];
    });
}
