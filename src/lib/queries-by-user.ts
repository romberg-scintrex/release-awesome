import { cache } from "react";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from "@/lib/supabase/config";
import type { Profile, ProfileStatus, BlogPost, Project, Testimonial, AboutScene, AboutEntry, Tool, ToolKind } from "@/lib/types";
import { isIndexable } from "@/lib/indexing";
import { resolveSurface } from "@/lib/tool-surface";
import { mapProjectRow, mapTestimonialRow, mapAboutSceneRow, mapAboutEntryRow, type ProjectRow, type TestimonialRow, type AboutSceneRow, type AboutEntryRow } from "@/lib/queries";

// ─── 4.1  ProfileRow + mapProfileRow ─────────────────────────────────────────

export interface ProfileRow {
  id: string;
  username: string;
  /** Added by migration 0006; absent on a database still at 0005. */
  status?: string | null;
  name: string;
  short_name: string;
  role: string;
  university: string;
  location: string;
  email: string;
  description: string;
  social_github: string;
  social_linkedin: string;
  social_facebook: string;
  social_instagram: string;
  hero_back_url: string | null;
  hero_front_url: string | null;
  hero_mobile_url: string | null;
  about_image_url: string | null;
  cv_url: string | null;
  created_at: string;
  updated_at: string;
}

/** Only `approved` maps to live; anything else is treated as suspended. */
function toProfileStatus(value: string | null | undefined): ProfileStatus {
  // Fails closed. A row whose status we cannot read must not be published by
  // accident, and a database still at 0005 has no column at all.
  return value === "approved" ? "approved" : "suspended";
}

export function mapProfileRow(r: ProfileRow): Profile {
  return {
    id: r.id,
    username: r.username,
    status: toProfileStatus(r.status),
    name: r.name,
    shortName: r.short_name,
    role: r.role,
    university: r.university,
    location: r.location,
    email: r.email,
    description: r.description,
    social: {
      github: r.social_github,
      linkedin: r.social_linkedin,
      facebook: r.social_facebook,
      instagram: r.social_instagram,
    },
    heroBackURL: r.hero_back_url,
    heroFrontURL: r.hero_front_url,
    heroMobileURL: r.hero_mobile_url,
    aboutImageURL: r.about_image_url,
    cvURL: r.cv_url,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ─── 4.2  BlogPostRow + mapBlogPostRow ───────────────────────────────────────

export interface BlogPostRow {
  id: string;
  user_id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  cover_url: string | null;
  published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export function mapBlogPostRow(r: BlogPostRow): BlogPost {
  return {
    id: r.id,
    userId: r.user_id,
    slug: r.slug,
    title: r.title,
    summary: r.summary,
    content: r.content,
    coverUrl: r.cover_url,
    published: r.published,
    publishedAt: r.published_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ─── ToolRow Interface & Mapper ──────────────────────────────────────────────

export interface ToolRow {
  id: string;
  user_id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  icon: string | null;
  cover_url: string | null;
  gradient: string;
  kind: ToolKind;
  surface?: string | null;
  component_key: string | null;
  external_url: string | null;
  featured: boolean;
  published: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export function mapToolRow(r: ToolRow): Tool {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    tagline: r.tagline,
    description: r.description,
    category: r.category,
    icon: r.icon,
    coverURL: r.cover_url,
    gradient: r.gradient,
    kind: r.kind,
    surface: resolveSurface(r),
    componentKey: r.component_key,
    externalUrl: r.external_url,
    featured: r.featured,
    published: r.published,
    sortOrder: r.sort_order,
  };
}

// ─── Anon client (same pattern as queries.ts) ─────────────────────────────────

function anon() {
  return createSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// ─── 4.3  getProfileByUsername + getProjectsByUsername ───────────────────────

export const getProfileByUsername = cache(async (username: string): Promise<Profile | null> => {
  if (!isSupabaseConfigured) return null;
  try {
    const { data, error } = await anon()
      .from("profiles")
      .select("*")
      .eq("username", username)
      .maybeSingle();
    if (error || !data) return null;

    const profile = mapProfileRow(data as ProfileRow);

    // Approval gate, applied here rather than per-route. Migration 0006 narrows
    // the anonymous RLS policy to status = 'approved', so in a migrated
    // database this never fires - but every one of this function's call sites is
    // a public tenant read, across six files and twelve places including each
    // generateMetadata, and one omission would serve an unapproved portfolio.
    if (profile.status !== "approved") {
      if ((data as ProfileRow).status === undefined) {
        // Conservative on purpose: an absent column means we cannot tell who is
        // approved, and publishing by default would silently disable the only
        // control against username squatting. Loud, because the symptom - every
        // portfolio 404s - is otherwise baffling.
        console.error(
          "[profiles] no `status` column: apply supabase/migrations/0006_platform_signup.sql. " +
            "Every tenant portfolio will 404 until it is applied.",
        );
      }
      return null;
    }

    return profile;
  } catch {
    return null;
  }
});

/**
 * A handful of approved profiles, for the platform homepage showcase.
 *
 * Ordered newest first so the page changes as the platform grows. Returns `[]`
 * rather than throwing, so the homepage renders with nothing to show rather
 * than not at all - it has no other dependency on the database.
 */
export const getApprovedProfiles = cache(async (limit = 6): Promise<Profile[]> => {
  if (!isSupabaseConfigured) return [];
  try {
    const { data, error } = await anon()
      .from("profiles")
      .select("*")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return (data as ProfileRow[]).map(mapProfileRow);
  } catch {
    return [];
  }
});

export const getProjectsByUsername = cache(async (username: string): Promise<Project[]> => {
  if (!isSupabaseConfigured) return [];
  try {
    const profile = await getProfileByUsername(username);
    if (!profile) return [];
    const { data, error } = await anon()
      .from("projects")
      .select("*")
      .eq("user_id", profile.id)
      .eq("published", true)
      .order("sort_order", { ascending: true })
      .order("year", { ascending: false });
    if (error || !data) return [];
    return data.map((r) => mapProjectRow(r as ProjectRow));
  } catch {
    return [];
  }
});

// ─── 4.4  tools and tech stack ────────────────────────────────────────────────
//
// One table, two surfaces (G22, migration 0010). The rows are filtered in code
// rather than in SQL on purpose: before 0010 is applied there is no `surface`
// column to filter on, and `resolveSurface` infers it instead.

const publishedToolRows = cache(async (username: string): Promise<Tool[]> => {
  if (!isSupabaseConfigured) return [];
  try {
    const profile = await getProfileByUsername(username);
    if (!profile) return [];
    const { data, error } = await anon()
      .from("tools")
      .select("*")
      .eq("user_id", profile.id)
      .eq("published", true)
      .order("sort_order", { ascending: true });
    if (error || !data) return [];
    return data.map((r) => mapToolRow(r as ToolRow));
  } catch {
    return [];
  }
});

/** What visitors can use: the /:username/tools catalogue. Never the tech stack. */
export const getToolsByUsername = cache(async (username: string): Promise<Tool[]> =>
  (await publishedToolRows(username)).filter((t) => t.surface === "tool"),
);

/** The tech-stack marquee on /:username. Never the tools catalogue. */
export const getStackByUsername = cache(async (username: string): Promise<Tool[]> =>
  (await publishedToolRows(username)).filter((t) => t.surface === "stack"),
);

/**
 * One published tool of one tenant.
 *
 * Needed because `tools` is unique on `(user_id, slug)`, not on `slug` alone -
 * so `getToolBySlug()` in queries.ts, a single-owner lookup, would happily
 * return a *different* tenant's tool for the same slug.
 */
export const getToolByUsernameAndSlug = cache(
  async (username: string, slug: string): Promise<Tool | null> => {
    if (!isSupabaseConfigured) return null;
    try {
      // Resolves the approval gate for free: getProfileByUsername returns null
      // for anything that is not approved.
      const profile = await getProfileByUsername(username);
      if (!profile) return null;
      const { data, error } = await anon()
        .from("tools")
        .select("*")
        .eq("user_id", profile.id)
        .eq("slug", slug)
        .eq("published", true)
        .maybeSingle();
      if (error || !data) return null;
      return mapToolRow(data as ToolRow);
    } catch {
      return null;
    }
  },
);

export const getTestimonialsByUsername = cache(async (username: string): Promise<Testimonial[]> => {
  if (!isSupabaseConfigured) return [];
  try {
    const profile = await getProfileByUsername(username);
    if (!profile) return [];
    const { data, error } = await anon()
      .from("testimonials")
      .select("*")
      .eq("user_id", profile.id)
      .eq("published", true)
      .order("sort_order", { ascending: true });
    if (error || !data) return [];
    return data.map((r) => mapTestimonialRow(r as TestimonialRow));
  } catch {
    return [];
  }
});

export const getAboutScenesByUsername = cache(async (username: string): Promise<AboutScene[]> => {
  if (!isSupabaseConfigured) return [];
  try {
    const profile = await getProfileByUsername(username);
    if (!profile) return [];
    const { data, error } = await anon()
      .from("about_scenes")
      .select("*")
      .eq("user_id", profile.id)
      .order("scene_order", { ascending: true });
    if (error || !data) return [];
    return data.map((r) => mapAboutSceneRow(r as AboutSceneRow));
  } catch {
    return [];
  }
});

/**
 * Section 2 of a tenant's About page. RLS lets an anonymous reader see only
 * published rows, so no filter is repeated here. Empty before migration 0012 is
 * applied (the missing table is an error, which reads as "nothing").
 */
export const getAboutEntriesByUsername = cache(async (username: string): Promise<AboutEntry[]> => {
  if (!isSupabaseConfigured) return [];
  try {
    const profile = await getProfileByUsername(username);
    if (!profile) return [];
    const { data, error } = await anon()
      .from("about_entries")
      .select("*")
      .eq("user_id", profile.id)
      .eq("published", true);
    if (error || !data) return [];
    return data.map((r) => mapAboutEntryRow(r as AboutEntryRow));
  } catch {
    return [];
  }
});

// ─── 4.5  getBlogsByUsername + getBlogByUsernameAndSlug ──────────────────────

export const getBlogsByUsername = cache(async (username: string): Promise<BlogPost[]> => {
  if (!isSupabaseConfigured) return [];
  try {
    const profile = await getProfileByUsername(username);
    if (!profile) return [];
    const { data, error } = await anon()
      .from("blogs")
      .select("*")
      .eq("user_id", profile.id)
      .eq("published", true)
      .order("published_at", { ascending: false });
    if (error || !data) return [];
    return data.map((r) => mapBlogPostRow(r as BlogPostRow));
  } catch {
    return [];
  }
});

export const getBlogByUsernameAndSlug = cache(async (username: string, slug: string): Promise<BlogPost | null> => {
  if (!isSupabaseConfigured) return null;
  try {
    const profile = await getProfileByUsername(username);
    if (!profile) return null;
    const { data, error } = await anon()
      .from("blogs")
      .select("*")
      .eq("user_id", profile.id)
      .eq("slug", slug)
      .eq("published", true)
      .maybeSingle();
    if (error || !data) return null;
    return mapBlogPostRow(data as BlogPostRow);
  } catch {
    return null;
  }
});


// ─── Indexing: what has content ─────────────────────────────────────────────

/** Tables whose published rows make a portfolio "have content". */
/**
 * Tables that may not exist yet (their migration is applied after the deploy).
 * A failed count there is 0, not "unknown" - otherwise every portfolio would
 * read as indexable until the migration lands, undoing the noindex rule.
 */
const OPTIONAL_CONTENT_TABLES: ReadonlySet<string> = new Set(["about_entries"]);

const CONTENT_TABLES = ["projects", "blogs", "tools", "testimonials", "about_scenes", "about_entries"] as const;

/**
 * How many published items a tenant has, across projects, posts, tools,
 * testimonials and About scenes; `null` if any count could not be read.
 * Never throws. See `lib/indexing.ts` for why `null` is not 0.
 */
export const getPublishedItemCount = cache(async (profileId: string): Promise<number | null> => {
  if (!isSupabaseConfigured) return null;
  try {
    const client = anon();
    const counts = await Promise.all(
      CONTENT_TABLES.map(async (t) => {
        const { count, error } = await client
          .from(t)
          .select("id", { count: "exact", head: true })
          .eq("user_id", profileId)
          .eq("published", true);
        if (error) return OPTIONAL_CONTENT_TABLES.has(t) ? 0 : null;
        return count ?? 0;
      }),
    );
    if (counts.some((c) => c === null)) return null;
    return (counts as number[]).reduce((a, b) => a + b, 0);
  } catch {
    return null;
  }
});

/** Cap on rows read per table for the sitemap and showcase; far above current scale. */
const BULK_LIMIT = 5000;

/**
 * Approved profiles that pass `isIndexable`, newest first, with their published
 * posts - for the sitemap and the homepage showcase, which must not advertise an
 * empty or default-named account. Four bulk reads, not one per tenant.
 * Never throws; returns [] on any failure.
 */
export const getIndexableProfiles = cache(
  async (limit = BULK_LIMIT): Promise<{ profile: Profile; posts: { slug: string; at: string | null }[] }[]> => {
    if (!isSupabaseConfigured) return [];
    try {
      const client = anon();
      const { data: rows, error } = await client
        .from("profiles")
        .select("*")
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(BULK_LIMIT);
      if (error || !rows) return [];

      const withContent = new Set<string>();
      for (const t of CONTENT_TABLES) {
        const { data, error: e } = await client
          .from(t)
          .select("user_id")
          .eq("published", true)
          .limit(BULK_LIMIT);
        if (e) return []; // a partial picture would wrongly hide portfolios
        for (const r of data ?? []) if (typeof r.user_id === "string") withContent.add(r.user_id);
      }

      const { data: blogRows } = await client
        .from("blogs")
        .select("user_id, slug, published_at")
        .eq("published", true)
        .limit(BULK_LIMIT);
      const postsBy = new Map<string, { slug: string; at: string | null }[]>();
      for (const b of blogRows ?? []) {
        const list = postsBy.get(b.user_id as string) ?? [];
        list.push({ slug: b.slug as string, at: (b.published_at as string | null) ?? null });
        postsBy.set(b.user_id as string, list);
      }

      return (rows as ProfileRow[])
        .map(mapProfileRow)
        .filter((p) => isIndexable(p, withContent.has(p.id) ? 1 : 0))
        .slice(0, limit)
        .map((profile) => ({ profile, posts: postsBy.get(profile.id) ?? [] }));
    } catch {
      return [];
    }
  },
);
