import { describe, it, expect } from "vitest";
import {
  mapProjectRow,
  mapTestimonialRow,
  mapToolRow,
  type ProjectRow,
  type TestimonialRow,
  type ToolRow,
} from "./queries";

describe("mapProjectRow", () => {
  const minimalRow: ProjectRow = {
    id: "1",
    slug: "test-project",
    title: "Test Project",
    short_description: "Short desc",
    long_description: "Long desc",
  };

  it("maps a minimal row with defaults", () => {
    const result = mapProjectRow(minimalRow);
    expect(result.id).toBe("1");
    expect(result.slug).toBe("test-project");
    expect(result.title).toBe("Test Project");
    expect(result.shortDescription).toBe("Short desc");
    expect(result.longDescription).toBe("Long desc");
    expect(result.categories).toEqual([]);
    expect(result.technologies).toEqual([]);
    expect(result.year).toBe(new Date().getFullYear());
    expect(result.featured).toBe(false);
    expect(result.published).toBe(false);
    expect(result.gallery).toEqual([]);
    expect(result.thumbnailURL).toBeNull();
    expect(result.liveURL).toBeNull();
    expect(result.githubURL).toBeNull();
    expect(result.linkedinURL).toBeNull();
    expect(result.sortOrder).toBe(0);
  });

  it("maps a full row", () => {
    const fullRow: ProjectRow = {
      ...minimalRow,
      categories: ["Web"],
      technologies: ["Go", "Next.js"],
      year: 2025,
      featured: true,
      published: true,
      gallery: [{ type: "image", url: "/img.webp", caption: "Screenshot" }],
      thumbnail_url: "/thumb.webp",
      live_url: "https://example.com",
      github_url: "https://github.com/test",
      linkedin_url: "https://linkedin.com/test",
      gradient: "from-blue-500 to-purple-500",
      sort_order: 5,
    };
    const result = mapProjectRow(fullRow);
    expect(result.featured).toBe(true);
    expect(result.published).toBe(true);
    expect(result.year).toBe(2025);
    expect(result.technologies).toEqual(["Go", "Next.js"]);
    expect(result.thumbnailURL).toBe("/thumb.webp");
    expect(result.liveURL).toBe("https://example.com");
    expect(result.gradient).toBe("from-blue-500 to-purple-500");
    expect(result.sortOrder).toBe(5);
  });
});

describe("mapTestimonialRow", () => {
  it("maps with defaults", () => {
    const row: TestimonialRow = { id: "t1", quote: "Great!", name: "John" };
    const result = mapTestimonialRow(row);
    expect(result.id).toBe("t1");
    expect(result.quote).toBe("Great!");
    expect(result.name).toBe("John");
    expect(result.role).toBe("");
    expect(result.avatarURL).toBeNull();
    expect(result.published).toBe(false);
    expect(result.sortOrder).toBe(0);
  });

  it("maps full row", () => {
    const row: TestimonialRow = {
      id: "t2",
      quote: "Amazing work",
      name: "Jane",
      role: "CTO",
      avatar_url: "/avatar.webp",
      published: true,
      sort_order: 3,
    };
    const result = mapTestimonialRow(row);
    expect(result.role).toBe("CTO");
    expect(result.avatarURL).toBe("/avatar.webp");
    expect(result.published).toBe(true);
    expect(result.sortOrder).toBe(3);
  });
});

describe("mapToolRow", () => {
  it("maps minimal row with defaults", () => {
    const row: ToolRow = { id: "tool1", slug: "my-tool", name: "My Tool" };
    const result = mapToolRow(row);
    expect(result.id).toBe("tool1");
    expect(result.slug).toBe("my-tool");
    expect(result.name).toBe("My Tool");
    expect(result.tagline).toBe("");
    expect(result.description).toBe("");
    expect(result.category).toBe("Utility");
    expect(result.icon).toBeNull();
    expect(result.coverURL).toBeNull();
    expect(result.gradient).toBe("from-brand-violet via-brand-fuchsia to-brand-rose");
    expect(result.kind).toBe("embedded");
    expect(result.componentKey).toBeNull();
    expect(result.externalUrl).toBeNull();
    expect(result.featured).toBe(false);
    expect(result.published).toBe(false);
    expect(result.sortOrder).toBe(0);
  });

  it("maps full row", () => {
    const row: ToolRow = {
      id: "tool2",
      slug: "ext-tool",
      name: "External Tool",
      tagline: "A tagline",
      description: "A description",
      category: "Design",
      icon: "palette",
      cover_url: "/tool-cover.webp",
      gradient: "from-blue-400 to-green-400",
      kind: "external",
      component_key: null,
      external_url: "https://example.com/tool",
      featured: true,
      published: true,
      sort_order: 5,
    };
    const result = mapToolRow(row);
    expect(result.name).toBe("External Tool");
    expect(result.tagline).toBe("A tagline");
    expect(result.description).toBe("A description");
    expect(result.category).toBe("Design");
    expect(result.icon).toBe("palette");
    expect(result.coverURL).toBe("/tool-cover.webp");
    expect(result.gradient).toBe("from-blue-400 to-green-400");
    expect(result.kind).toBe("external");
    expect(result.externalUrl).toBe("https://example.com/tool");
    expect(result.featured).toBe(true);
    expect(result.published).toBe(true);
    expect(result.sortOrder).toBe(5);
  });

  it("defaults kind to embedded when not external", () => {
    const row: ToolRow = { id: "t3", slug: "emb", name: "Embedded", kind: "embedded" };
    expect(mapToolRow(row).kind).toBe("embedded");
  });

  it("maps component_key when provided", () => {
    const row: ToolRow = {
      id: "t4",
      slug: "comp",
      name: "Component Tool",
      component_key: "ColorPicker",
    };
    expect(mapToolRow(row).componentKey).toBe("ColorPicker");
  });
});

describe("mapToolRow surface", () => {
  const base: ToolRow = { id: "1", slug: "s", name: "N" };

  it("carries the stored surface", () => {
    expect(mapToolRow({ ...base, surface: "stack" }).surface).toBe("stack");
    expect(mapToolRow({ ...base, surface: "tool", kind: "external" }).surface).toBe("tool");
  });

  it("infers a tech-stack entry for a row from before migration 0010", () => {
    expect(mapToolRow({ ...base, kind: "external", component_key: null }).surface).toBe("stack");
  });
});
