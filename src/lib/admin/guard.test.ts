import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { decideAdminAccess } from "./guard";
import type { OwnProfile } from "./session";

const own = (username: string): OwnProfile => ({ id: "u", username, status: "approved", email: "x@y.z", consentVersion: null });

describe("decideAdminAccess", () => {
  it("lets a user into their own panel", () => {
    const a = decideAdminAccess("alice", own("alice"));
    expect(a.kind).toBe("allow");
  });

  it("sends a signed-out visitor to sign in", () => {
    expect(decideAdminAccess("alice", null)).toEqual({ kind: "signin" });
  });

  it("sends another tenant to THEIR OWN panel, never into the one they asked for", () => {
    expect(decideAdminAccess("alice", own("bob"))).toEqual({ kind: "redirect", to: "/bob/admin" });
  });

  it("treats a non-existent username like any other mismatch", () => {
    expect(decideAdminAccess("nobody-here", own("bob"))).toEqual({ kind: "redirect", to: "/bob/admin" });
  });

  it("canonicalises case once", () => {
    expect(decideAdminAccess("Alice", own("alice"))).toEqual({ kind: "redirect", to: "/alice/admin" });
  });

  it("P1: for any two distinct users, A is never allowed into B's panel", () => {
    const name = fc.stringMatching(/^[a-z0-9]{3,10}$/);
    fc.assert(
      fc.property(name, name, (a, b) => {
        fc.pre(a !== b);
        const result = decideAdminAccess(b, own(a)); // A signed in, asking for B's panel
        expect(result.kind).toBe("redirect");
        if (result.kind === "redirect") expect(result.to).toBe(`/${a}/admin`);
      }),
      { numRuns: 200 },
    );
  });
});
