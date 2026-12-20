/**
 * Row types and row -> domain mappers for the tenant tables.
 *
 * This file used to be the single-owner read layer (`getSettings`, `getPosts`,
 * `getTools`, `getAboutScenes`, ...). Those queried without a `user_id`, which
 * is exactly what a multi-tenant site must not do; nothing called them once the
 * root became the platform homepage, and they were deleted. What remains is
 * pure mapping, shared by `queries-by-user.ts` (public reads) and
 * `admin/queries.ts` (owner-scoped reads). It does no I/O.
 */
import { resolveSurface } from "@/lib/tool-surface";
import type { AboutEntry, AboutEntryKind, Testimonial, Tool, ToolKind, GalleryItem, Project, ProjectCategory, AboutScene } from "@/lib/types";

export interface ProjectRow {
  id: string;
  slug: string;
  title: string;
  short_description: string;
  long_description: string;
  categories?: ProjectCategory[];
  technologies?: string[];
  year?: number;
  featured?: boolean;
  published?: boolean;
  gallery?: GalleryItem[];
  thumbnail_url?: string | null;
  live_url?: string | null;
  github_url?: string | null;
  linkedin_url?: string | null;
  gradient?: string | null;
  sort_order?: number;
}

export function mapProjectRow(r: ProjectRow): Project {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    shortDescription: r.short_description,
    longDescription: r.long_description,
    categories: (r.categories ?? []) as ProjectCategory[],
    technologies: r.technologies ?? [],
    year: r.year ?? new Date().getFullYear(),
    featured: Boolean(r.featured),
    published: Boolean(r.published),
    gallery: Array.isArray(r.gallery) ? (r.gallery as GalleryItem[]) : [],
    thumbnailURL: r.thumbnail_url ?? null,
    liveURL: r.live_url ?? null,
    githubURL: r.github_url ?? null,
    linkedinURL: r.linkedin_url ?? null,
    gradient: r.gradient ?? "from-brand-violet via-brand-fuchsia to-brand-rose",
    sortOrder: r.sort_order ?? 0
  };
}

export interface TestimonialRow {
  id: string;
  quote: string;
  name: string;
  role?: string;
  avatar_url?: string | null;
  published?: boolean;
  sort_order?: number;
}

export function mapTestimonialRow(r: TestimonialRow): Testimonial {
  return {
    id: r.id,
    quote: r.quote,
    name: r.name,
    role: r.role ?? "",
    avatarURL: r.avatar_url ?? null,
    published: Boolean(r.published),
    sortOrder: r.sort_order ?? 0,
  };
}

export interface ToolRow {
  id: string;
  slug: string;
  name: string;
  tagline?: string;
  description?: string;
  category?: string;
  icon?: string | null;
  cover_url?: string | null;
  gradient?: string;
  kind?: "embedded" | "external";
  surface?: string | null;
  component_key?: string | null;
  external_url?: string | null;
  featured?: boolean;
  published?: boolean;
  sort_order?: number;
}

export function mapToolRow(r: ToolRow): Tool {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    tagline: r.tagline ?? "",
    description: r.description ?? "",
    category: r.category ?? "Utility",
    icon: r.icon ?? null,
    coverURL: r.cover_url ?? null,
    gradient: r.gradient ?? "from-brand-violet via-brand-fuchsia to-brand-rose",
    kind: (r.kind === "external" ? "external" : "embedded") as ToolKind,
    surface: resolveSurface(r),
    componentKey: r.component_key ?? null,
    externalUrl: r.external_url ?? null,
    featured: Boolean(r.featured),
    published: Boolean(r.published),
    sortOrder: r.sort_order ?? 0,
  };
}

export interface AboutSceneRow {
  id: string;
  scene_order?: number;
  badge_text?: string | null;
  title_primary: string;
  title_highlight?: string | null;
  subtitle_code?: string | null;
  description: string;
  text_position?: "left" | "right";
  bg_kinetic_text?: string | null;
  button_label?: string | null;
  button_url?: string | null;
}

export function mapAboutSceneRow(r: AboutSceneRow): AboutScene {
  return {
    id: r.id,
    scene_order: r.scene_order ?? 0,
    badge_text: r.badge_text ?? null,
    title_primary: r.title_primary,
    title_highlight: r.title_highlight ?? null,
    subtitle_code: r.subtitle_code ?? null,
    description: r.description,
    text_position: r.text_position === "right" ? "right" : "left",
    bg_kinetic_text: r.bg_kinetic_text ?? null,
    button_label: r.button_label ?? null,
    button_url: r.button_url ?? null,
  };
}

/** Lightweight anon client for public reads (no cookies → pages stay cacheable). */

export interface AboutEntryRow {
  id: string;
  kind: string;
  title: string;
  organization?: string | null;
  location?: string | null;
  start_year: number;
  end_year?: number | null;
  is_current?: boolean | null;
  description?: string | null;
  published?: boolean | null;
}

export function mapAboutEntryRow(r: AboutEntryRow): AboutEntry {
  return {
    id: r.id,
    kind: (r.kind === "education" ? "education" : "experience") as AboutEntryKind,
    title: r.title,
    organization: r.organization ?? "",
    location: r.location ?? "",
    startYear: r.start_year,
    endYear: r.end_year ?? null,
    current: Boolean(r.is_current),
    description: r.description ?? "",
    published: r.published !== false,
  };
}
