import type { MetadataRoute } from "next";
import { PLATFORM } from "@/lib/utils";
import { RELEASES } from "@/lib/releases";
import { getIndexableProfiles } from "@/lib/queries-by-user";

export const revalidate = 3600;

/**
 * The platform's pages, plus every portfolio that has earned indexing (a name of
 * its own and at least one published item - see lib/indexing.ts) with its blog
 * index and published posts. Suspended and empty portfolios are absent, so the
 * sitemap never advertises something the page itself marks `noindex`.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = PLATFORM.url;
  const platform: MetadataRoute.Sitemap = [
    { url: base, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/register`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/contact`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/releases`, changeFrequency: "monthly", priority: 0.3 },
    ...RELEASES.map((r) => ({ url: `${base}/releases/tag/${r.version}`, priority: 0.2 })),
  ];

  const tenants = (await getIndexableProfiles()).flatMap(({ profile, posts }) => {
    const root = `${base}/${profile.username}`;
    return [
      { url: root, lastModified: profile.updatedAt || undefined, changeFrequency: "weekly" as const, priority: 0.7 },
      ...(posts.length > 0 ? [{ url: `${root}/blog`, changeFrequency: "weekly" as const, priority: 0.5 }] : []),
      ...posts.map((p) => ({
        url: `${root}/blog/${p.slug}`,
        lastModified: p.at ?? undefined,
        priority: 0.4,
      })),
    ];
  });

  return [...platform, ...tenants];
}
