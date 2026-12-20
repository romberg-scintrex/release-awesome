import type { ProjectCategory, GalleryItem, ToolKind, ToolSurface, AboutEntryKind } from '@/lib/types'

export interface ProjectInput {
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

export interface TestimonialInput {
  quote: string;
  name: string;
  role: string;
  avatarURL: string|null;
  published: boolean;
  sortOrder: number;
}

/**
 * The profile editor's payload.
 *
 * Carries only what `profiles` has a column for. `url`, `homeShowTools`,
 * `homeShowBlog` and `stat` were removed on 2026-11-01: `profiles` has no such
 * columns, `getSettingsForAdmin` returns them hardcoded, and `updateSettings`
 * never wrote them - so each was a control that silently did not save. Adding
 * any of them back needs a migration first.
 *
 * `username` and `status` are deliberately absent too: changing a username
 * breaks every published link and collides with the reserved list, and approval
 * is an operator action in the Supabase dashboard.
 */
export interface SettingsInput {
  name: string;
  shortName: string;
  role: string;
  university: string;
  location: string;
  /** Publicly displayed address. NOT the contact-form recipient. */
  email: string;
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
}

/**
 * A per-tenant blog post, for the `blogs` table.
 *
 * Unique on `(user_id, slug)`, so a slug only collides within one tenant.
 */
export interface BlogInput {
  slug: string;
  title: string;
  summary: string;
  content: string;
  coverUrl: string | null;
  published: boolean;
  publishedAt: string | null;
}

export interface ToolInput {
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
  componentKey: string | null;
  externalUrl: string | null;
  featured: boolean;
  published: boolean;
  sortOrder: number;
}
/** An About section 2 entry (experience or education) as the admin edits it. Maps to `about_entries`. */
export interface AboutEntryInput {
  kind: AboutEntryKind;
  title: string;
  organization: string;
  location: string;
  /** Typed as text in the form; validated to a whole year on the server. */
  startYear: string;
  endYear: string;
  current: boolean;
  description: string;
  published: boolean;
}

/** An About-page scene as the admin edits it. Maps to `about_scenes`. */
export interface AboutSceneInput {
  /** Position on the About page, 1..MAX_ABOUT_SCENES. Stored as `scene_order`. */
  sceneOrder: number;
  badgeText: string;
  titlePrimary: string;
  titleHighlight: string;
  description: string;
  textPosition: "left" | "right";
  bgKineticText: string;
  buttonLabel: string;
  buttonUrl: string;
  published: boolean;
}
