import { describe, it, expect } from "vitest";
import { RELEASES, getRelease, isVersionTag, releaseHeading } from "./releases";

describe("releases", () => {
  it("every entry has a valid tag and an ISO date, and tags are unique", () => {
    for (const r of RELEASES) {
      expect(isVersionTag(r.version)).toBe(true);
      expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(new Set(RELEASES.map((r) => r.version)).size).toBe(RELEASES.length);
  });
  it("is ordered newest first", () => {
    const dates = RELEASES.map((r) => r.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });
  it("accepts v37.1 and rejects junk", () => {
    expect(isVersionTag("v37.1")).toBe(true);
    for (const bad of ["37.1", "v", "v1.", "v1.0/../x", "latest"]) expect(isVersionTag(bad)).toBe(false);
  });
  it("formats the heading as 'v1.0 - date'", () => {
    expect(releaseHeading({ version: "v1.0", date: "2026-12-20", title: "", changes: [] })).toBe(
      "v1.0 - 20 December 2026",
    );
    expect(getRelease("v999")).toBeUndefined();
  });
});
