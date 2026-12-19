/**
 * Every admin nav link must lead somewhere.
 *
 * Casbin used to filter this list, and because an unmatched subject fell back
 * to ["dashboard"] it incidentally hid four entries whose pages had never been
 * built. Removing Casbin removed that accident too, so the list is now checked
 * against the filesystem: adding a link before its page exists fails here
 * rather than handing a signed-in tenant a 404.
 */
import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { ADMIN_NAV_SUBPATHS, adminNavItems } from "./index";

/** "/projects" -> "src/app/(portfolio)/[username]/admin/projects/page.tsx" */
function pageFor(sub: string): string {
  return `src/app/(portfolio)/[username]/admin${sub}/page.tsx`;
}

const SUBS: string[] = ADMIN_NAV_SUBPATHS.map((i) => i.sub);

describe("admin navigation", () => {
  it("has at least the dashboard", () => {
    expect(SUBS).toContain("");
  });

  it.each(SUBS)("%j resolves to a real page", (sub) => {
    expect(existsSync(pageFor(sub))).toBe(true);
  });

  it("links to no page that does not exist", () => {
    expect(SUBS.filter((sub) => !existsSync(pageFor(sub)))).toEqual([]);
  });

  it("builds every href under the user's own admin path", () => {
    for (const item of adminNavItems("alice")) {
      expect(item.href).toMatch(/^\/alice\/admin(\/|$)/);
    }
  });

  it("does not link to the old About pair, which never had pages", () => {
    // About is now a single section at /about (scenes); the section1/2 pair stays absent.
    for (const sub of ["/about/section1", "/about/section2"]) {
      expect(SUBS).not.toContain(sub);
    }
    expect(SUBS).toContain("/about");
  });

  it("links to Projects and Blog, whose pages exist", () => {
    for (const sub of ["/projects", "/blog"]) expect(SUBS).toContain(sub);
  });
});
