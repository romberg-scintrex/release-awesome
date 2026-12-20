import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { allTourTargets, tourForPath, tourSteps, type TourId } from "./tours";
import { ADMIN_NAV_SUBPATHS } from "@/components/Layouts/AdminNavbar";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return walk(p);
    return /\.tsx$/.test(f) && !/\.test\./.test(f) ? [p] : [];
  });
}
const SOURCE = [...walk("src/app"), ...walk("src/components")].map((f) => readFileSync(f, "utf8")).join("\n");

const IDS: TourId[] = [
  "dashboard", "projects", "projectForm", "blog", "blogForm",
  "tools", "toolForm", "about", "aboutForm", "about2", "about2Form", "testimonials", "settings", "account",
];

describe("tourForPath", () => {
  it.each([
    ["/alice/admin", "dashboard"],
    ["/alice/admin/projects", "projects"],
    ["/alice/admin/projects/new", "projectForm"],
    ["/alice/admin/projects/123", "projectForm"],
    ["/alice/admin/blog", "blog"],
    ["/alice/admin/blog/new", "blogForm"],
    ["/alice/admin/tools", "tools"],
    ["/alice/admin/tools/abc", "toolForm"],
    ["/alice/admin/about", "about"],
    ["/alice/admin/about/new", "aboutForm"],
    ["/alice/admin/about/xyz", "aboutForm"],
    ["/alice/admin/about/section-2", "about2"],
    ["/alice/admin/about/section-2/new", "about2Form"],
    ["/alice/admin/about/section-2/abc-123", "about2Form"],
    ["/alice/admin/testimonials", "testimonials"],
    ["/alice/admin/settings", "settings"],
    ["/alice/admin/account", "account"],
    ["/alice/admin/unknown", "dashboard"],
    ["/somewhere/else", "dashboard"],
  ])("%s -> %s", (path, id) => {
    expect(tourForPath(path)).toBe(id);
  });
});

describe("tour content", () => {
  it.each(IDS)("%s has steps with a title and description", (id) => {
    const steps = tourSteps(id);
    expect(steps.length).toBeGreaterThan(0);
    for (const s of steps) {
      expect(s.title.trim()).not.toBe("");
      expect(s.description.trim()).not.toBe("");
    }
  });

  it("descriptions are plain text (driver.js renders them as HTML)", () => {
    for (const id of IDS) for (const s of tourSteps(id)) expect(`${s.title}${s.description}`).not.toMatch(/[<>]/);
  });

  it("the dashboard tour explains every menu item", () => {
    const targets = tourSteps("dashboard").map((s) => s.target);
    for (const { sub } of ADMIN_NAV_SUBPATHS) {
      expect(targets).toContain(`nav-${sub.slice(1) || "dashboard"}`);
    }
  });

  it("every target a tour points at exists in the markup", () => {
    const missing = allTourTargets().filter((t) => {
      if (t.startsWith("nav-")) return !ADMIN_NAV_SUBPATHS.some(({ sub }) => `nav-${sub.slice(1) || "dashboard"}` === t);
      return !SOURCE.includes(`data-tour="${t}"`);
    });
    expect(missing).toEqual([]);
  });
});
