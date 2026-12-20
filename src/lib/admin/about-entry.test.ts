import { describe, it, expect } from "vitest";
import {
  validateAboutEntry,
  formatPeriod,
  sortEntries,
  splitPublishedEntries,
  MAX_ABOUT_ENTRIES_PER_KIND,
} from "./about-entry";
import type { AboutEntryInput } from "@/lib/admin/types";
import type { AboutEntry } from "@/lib/types";

const NOW = new Date("2026-12-20T00:00:00Z");
const base: AboutEntryInput = {
  kind: "experience",
  title: "Engineer",
  organization: "Acme",
  location: "Remote",
  startYear: "2020",
  endYear: "2023",
  current: false,
  description: "Did things.",
  published: true,
};
const ok = (over: Partial<AboutEntryInput> = {}) => validateAboutEntry({ ...base, ...over }, NOW);

describe("validateAboutEntry", () => {
  it("accepts a normal entry and normalises it to column names", () => {
    expect(ok()).toEqual({
      ok: true,
      value: {
        kind: "experience", title: "Engineer", organization: "Acme", location: "Remote",
        start_year: 2020, end_year: 2023, is_current: false, description: "Did things.", published: true,
      },
    });
  });

  it("requires a kind and a title, with a message that fits the kind", () => {
    expect(ok({ kind: "other" as never }).ok).toBe(false);
    expect(ok({ title: "  " })).toEqual({ ok: false, error: "Add your role." });
    expect(ok({ kind: "education", title: "" })).toEqual({ ok: false, error: "Add the degree or programme." });
  });

  it.each(["", "20", "20201", "abcd", "2e3", "-2020", "2020.5"])("rejects the start year %j", (y) => {
    expect(ok({ startYear: y }).ok).toBe(false);
  });

  it("bounds the years: 1950 up to next year", () => {
    expect(ok({ startYear: "1949", endYear: "" }).ok).toBe(false);
    expect(ok({ startYear: "1950", endYear: "" }).ok).toBe(true);
    expect(ok({ startYear: "2027", endYear: "" }).ok).toBe(true);
    expect(ok({ startYear: "2028", endYear: "" }).ok).toBe(false);
  });

  it("refuses an end before the start, and an unreadable end", () => {
    expect(ok({ startYear: "2022", endYear: "2021" }).ok).toBe(false);
    expect(ok({ endYear: "soon" }).ok).toBe(false);
    expect(ok({ startYear: "2022", endYear: "2022" }).ok).toBe(true);
  });

  it("an ongoing entry has no end year, even if one was typed", () => {
    const r = ok({ current: true, endYear: "1999" });
    expect(r.ok && r.value).toMatchObject({ is_current: true, end_year: null });
  });

  it("an empty end year is allowed when it is not ongoing", () => {
    const r = ok({ endYear: "" });
    expect(r.ok && r.value.end_year).toBeNull();
  });

  it("enforces the length limits", () => {
    expect(ok({ title: "x".repeat(121) }).ok).toBe(false);
    expect(ok({ organization: "x".repeat(121) }).ok).toBe(false);
    expect(ok({ location: "x".repeat(81) }).ok).toBe(false);
    expect(ok({ description: "x".repeat(601) }).ok).toBe(false);
    expect(ok({ description: "x".repeat(600) }).ok).toBe(true);
  });

  it("is not fooled by non-string fields from a hand-made request", () => {
    expect(ok({ title: 5 as never }).ok).toBe(false);
    expect(ok({ startYear: 2020 as never }).ok).toBe(false);
    expect(ok({ published: "true" as never })).toMatchObject({ ok: true, value: { published: false } });
  });

  it("caps each kind at 10, the same number as the database trigger", () => {
    expect(MAX_ABOUT_ENTRIES_PER_KIND).toBe(10);
  });
});

const entry = (o: Partial<AboutEntry>): AboutEntry => ({
  id: Math.random().toString(36).slice(2),
  kind: "experience",
  title: "t",
  organization: "",
  location: "",
  startYear: 2020,
  endYear: null,
  current: false,
  description: "",
  published: true,
  ...o,
});

describe("formatPeriod", () => {
  it("formats ongoing, ranged and single-year entries", () => {
    expect(formatPeriod({ startYear: 2021, endYear: null, current: true })).toBe("2021 - Present");
    expect(formatPeriod({ startYear: 2018, endYear: 2022, current: false })).toBe("2018 - 2022");
    expect(formatPeriod({ startYear: 2020, endYear: null, current: false })).toBe("2020");
    expect(formatPeriod({ startYear: 2020, endYear: 2020, current: false })).toBe("2020");
  });
});

describe("sortEntries", () => {
  it("puts ongoing first, then newest end, then newest start", () => {
    const a = entry({ title: "old", startYear: 2010, endYear: 2012 });
    const b = entry({ title: "ongoing", startYear: 2019, current: true });
    const c = entry({ title: "recent", startYear: 2015, endYear: 2021 });
    const d = entry({ title: "same end, later start", startYear: 2018, endYear: 2021 });
    expect(sortEntries([a, b, c, d]).map((e) => e.title)).toEqual([
      "ongoing", "same end, later start", "recent", "old",
    ]);
  });

  it("does not mutate its input", () => {
    const list = [entry({ startYear: 2000, endYear: 2001 }), entry({ startYear: 2010, endYear: 2011 })];
    const copy = [...list];
    sortEntries(list);
    expect(list).toEqual(copy);
  });
});

describe("splitPublishedEntries", () => {
  it("shows nothing when nothing is published", () => {
    expect(splitPublishedEntries([]).any).toBe(false);
    expect(splitPublishedEntries([entry({ published: false })]).any).toBe(false);
  });

  it("groups by kind and drops drafts", () => {
    const r = splitPublishedEntries([
      entry({ kind: "experience", title: "job" }),
      entry({ kind: "education", title: "degree" }),
      entry({ kind: "education", title: "draft", published: false }),
    ]);
    expect(r.any).toBe(true);
    expect(r.experience.map((e) => e.title)).toEqual(["job"]);
    expect(r.education.map((e) => e.title)).toEqual(["degree"]);
  });

  it("an owner with only experience has an empty education group", () => {
    const r = splitPublishedEntries([entry({ kind: "experience" })]);
    expect(r.education).toEqual([]);
  });
});
