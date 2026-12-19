import { describe, it, expect } from "vitest";
import { PLATFORM_FOOTER_LINKS, platformCopyright } from "./platform";
import { ROOT_STATIC_SEGMENTS } from "./routes";

describe("platform footer links", () => {
  it.each(PLATFORM_FOOTER_LINKS.map((l) => [l.label, l.href]))(
    "%s points at a real root route",
    (_label, href) => {
      const segment = href.replace(/^\//, "");
      expect(segment).not.toContain("/");
      expect((ROOT_STATIC_SEGMENTS as readonly string[]).includes(segment)).toBe(true);
    },
  );

  it("has no duplicate hrefs", () => {
    const hrefs = PLATFORM_FOOTER_LINKS.map((l) => l.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("includes the links the consent text needs", () => {
    const hrefs = PLATFORM_FOOTER_LINKS.map((l) => l.href);
    expect(hrefs).toEqual(expect.arrayContaining(["/terms", "/privacy", "/contact"]));
  });

  it("builds the copyright line from the platform name", () => {
    expect(platformCopyright(2026)).toMatch(/^© 2026 \S/);
  });
});
