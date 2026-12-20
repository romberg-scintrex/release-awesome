// Shared, app-facing types (camelCase). DB rows (snake_case) are mapped to
// these in src/lib/queries.ts so components never see raw Supabase shapes.

export type ProjectCategory = "Web" | "AI" | "Backend Services"

export const PROJECT_CATEGORIES: ProjectCategory[] = ["Web", "AI", "Backend Services"]

export interface GalleryItem {
  type: "image" | "video";
  url: string;
  caption?: string;
}

export interface SlideItem {
  id: string;
  /** Background image. Ignored if `video` is provided. */
  image?: string;
  /** Background video (mp4). Autoplays muted + looped when active. */
  video?: string;
  /** Poster frame shown while the video loads. */
  poster?: string;
  title: string;
  description?: string;
  href?: string;
  ctaLabel?: string;
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  longDescription: string;
  categories: ProjectCategory[];
  technologies: string[];
  year: number;
  featured: boolean;
  published: boolean;
  gallery: GalleryItem[];
  thumbnailURL: string|null;
  liveURL: string|null;
  githubURL: string|null;
  linkedinURL: string|null;
  gradient: string;
  sortOrder: number;
}

export interface Testimonial {
  id: string;
  quote: string;
  name: string;
  role: string;
  avatarURL: string|null;
  published: boolean;
  sortOrder: number;
}

export interface Stat {
  value: number;
  suffix: string;
  label: string;
}

export interface SiteSettings {
  name: string;
  shortName: string;
  role: string;
  university: string;
  location: string;
  email: string;
  url: string;
  description: string;
  social: {
    github: string;
    linkedin: string;
    facebook: string;
    instagram: string;
  };
  heroBackURL: string|null;
  heroFrontURL: string|null;
  heroMobileURL: string|null;
  aboutImageURL: string|null;
  cvURL: string|null;
  homeShowTools: boolean;
  homeShowBlog: boolean;
  stats: Stat[]; /** Editable headline stats (GPA, projects shipped, …) for the About section. */
}

export type AboutEntryKind = "experience" | "education";

/** One line of an About page's section 2: a job, or a degree. */
export interface AboutEntry {
  id: string;
  kind: AboutEntryKind;
  /** Role (experience) or degree / programme (education). */
  title: string;
  organization: string;
  location: string;
  startYear: number;
  /** null with `current` false: no end year was given. */
  endYear: number | null;
  current: boolean;
  description: string;
  published: boolean;
}

export type ToolKind = "embedded" | "external";

/**
 * Where a `tools` row shows up. `stack` is a tech-stack entry (the marquee on
 * /:username); `tool` is something a visitor can use (/:username/tools).
 * Migration 0010. Before it, the two were indistinguishable (G22).
 */
export type ToolSurface = "tool" | "stack";

export interface Tool {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  icon: string|null;
  coverURL: string|null;
  gradient: string;
  kind: ToolKind;
  surface: ToolSurface;
  componentKey: string | null; // registry key when kind === "embedded"
  externalUrl: string | null; // link target when kind === "external"
  featured: boolean;
  published: boolean;
  sortOrder: number;
}

export interface AboutScene {
  id: string;
  scene_order: number;
  badge_text: string | null;
  title_primary: string;
  title_highlight: string | null;
  subtitle_code: string | null;
  description: string;
  text_position: "left" | "right";
  bg_kinetic_text: string | null;
  button_label: string | null;
  button_url: string | null;
}

/**
 * Whether a portfolio is being served. Every portfolio is live the moment its
 * owner registers (ADR-020); there is no review. `suspended` is the operator's
 * takedown switch, set from the Supabase dashboard - there is no in-app panel -
 * and it is reversible: the tenant keeps their content and can still sign in.
 */
export type ProfileStatus = "approved" | "suspended";

export interface Profile {
  id: string;               // UUID = auth.users.id
  username: string;
  status: ProfileStatus;
  name: string;
  shortName: string;
  role: string;
  university: string;
  location: string;
  email: string;
  description: string;
  social: {
    github: string;
    linkedin: string;
    facebook: string;
    instagram: string;
  };
  heroBackURL: string | null;
  heroFrontURL: string | null;
  heroMobileURL: string | null;
  aboutImageURL: string | null;
  cvURL: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BlogPost {
  id: string;
  userId: string;
  slug: string;
  title: string;
  summary: string;
  content: string;       // Markdown
  coverUrl: string | null;
  published: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
