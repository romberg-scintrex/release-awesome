import { describe, it, expect } from "vitest";
import { resolveSurface } from "./tool-surface";

describe("resolveSurface", () => {
  it("trusts the column once the migration is applied", () => {
    expect(resolveSurface({ surface: "stack", kind: "embedded", component_key: "qr" })).toBe("stack");
    expect(resolveSurface({ surface: "tool", kind: "external", component_key: null })).toBe("tool");
  });

  it("before the migration, an external row with no component is tech stack", () => {
    expect(resolveSurface({ kind: "external", component_key: null })).toBe("stack");
    expect(resolveSurface({ surface: null, kind: "external" })).toBe("stack");
  });

  it("before the migration, an embedded row is a tool", () => {
    expect(resolveSurface({ kind: "embedded", component_key: "qr" })).toBe("tool");
    expect(resolveSurface({})).toBe("tool");
  });

  it("ignores an unknown value rather than trusting it", () => {
    expect(resolveSurface({ surface: "other", kind: "embedded" })).toBe("tool");
  });
});
