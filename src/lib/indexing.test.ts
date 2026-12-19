import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { hasDefaultName, isIndexable } from "./indexing";

const p = (over: Partial<{ name: string; email: string; status: "approved" | "suspended" }> = {}) => ({
  name: "Jane Doe",
  email: "jane.doe@example.com",
  status: "approved" as const,
  ...over,
});

describe("hasDefaultName", () => {
  it("is true for an empty name and for the email's local part", () => {
    expect(hasDefaultName(p({ name: "" }))).toBe(true);
    expect(hasDefaultName(p({ name: "  " }))).toBe(true);
    expect(hasDefaultName(p({ name: "JANE.DOE" }))).toBe(true);
  });
  it("is false for a real name", () => {
    expect(hasDefaultName(p())).toBe(false);
  });
});

describe("isIndexable", () => {
  it("needs a real name AND a published item", () => {
    expect(isIndexable(p(), 1)).toBe(true);
    expect(isIndexable(p(), 0)).toBe(false);
    expect(isIndexable(p({ name: "jane.doe" }), 5)).toBe(false);
  });
  it("a suspended portfolio is never indexable, whatever it holds", () => {
    expect(isIndexable(p({ status: "suspended" }), 9)).toBe(false);
    expect(isIndexable(p({ status: "suspended" }), null)).toBe(false);
  });
  it("an unknown count does not deindex an approved portfolio", () => {
    expect(isIndexable(p(), null)).toBe(true);
  });
  it("property: with zero published items, nothing approved is indexable", () => {
    fc.assert(
      fc.property(fc.string(), fc.emailAddress(), (name, email) => !isIndexable(p({ name, email }), 0)),
    );
  });
});
