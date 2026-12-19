/**
 * Guards the one invariant that cannot be observed at runtime: a username equal
 * to a static root segment produces a tenant whose portfolio is unreachable,
 * and Next.js reports nothing because static routes simply win.
 */
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { ROOT_STATIC_SEGMENTS, footerKind, isBareRoute, isTenantSegment, routeKind } from "./routes";

function reservedFromMigrations(): string[] {
  const dir = "supabase/migrations";
  const names: string[] = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql"))) {
    const sql = readFileSync(`${dir}/${file}`, "utf8");
    // Each reservation is `insert into public.reserved_usernames ... ;` or
    // ends at `on conflict`. Later migrations may add names, so read them all.
    for (const m of sql.matchAll(/insert into public\.reserved_usernames[\s\S]*?(?:on conflict|;)/g)) {
      for (const n of m[0].matchAll(/\('([^']+)'\)/g)) names.push(n[1]);
    }
  }
  return names;
}

describe("root static segments", () => {
  it("are all reserved in the migration", () => {
    const reserved = new Set(reservedFromMigrations());
    const unreserved = ROOT_STATIC_SEGMENTS.filter((s) => !reserved.has(s));
    // A root route whose name is registerable means one tenant gets a portfolio
    // that can never be served, with no error anywhere.
    expect(unreserved).toEqual([]);
  });
});

describe("isTenantSegment", () => {
  it.each([...ROOT_STATIC_SEGMENTS])("rejects the platform segment %s", (segment) => {
    expect(isTenantSegment(segment)).toBe(false);
  });

  it.each(["dimasyudhana", "jane-doe", "user123"])("accepts the tenant %s", (segment) => {
    expect(isTenantSegment(segment)).toBe(true);
  });

  it("rejects the empty segment and Next.js internals", () => {
    expect(isTenantSegment("")).toBe(false);
    expect(isTenantSegment("_next")).toBe(false);
  });
});

describe("routeKind", () => {
  it("treats the root as the platform", () => {
    expect(routeKind("/")).toBe("platform");
  });
  it.each(["login", "register", "terms", "privacy", "contact", "releases"])(
    "treats /%s as the platform",
    (seg) => expect(routeKind(`/${seg}`)).toBe("platform"),
  );
  it("sends /releases/tag/* to the platform", () => {
    expect(routeKind("/releases/tag/v1.0")).toBe("platform");
  });
  it("treats the CMS, at root or under a username, as cms", () => {
    expect(routeKind("/admin")).toBe("cms");
    expect(routeKind("/admin/tools/new")).toBe("cms");
    expect(routeKind("/alice/admin")).toBe("cms");
    expect(routeKind("/alice/admin/settings")).toBe("cms");
  });
  it("treats the legacy owner pages as legacy", () => {
    expect(routeKind("/about")).toBe("legacy");
    expect(routeKind("/blog/some-post")).toBe("legacy");
  });
  it("treats a username and its children as tenant", () => {
    expect(routeKind("/alice")).toBe("tenant");
    expect(routeKind("/alice/about")).toBe("tenant");
    expect(routeKind("/alice/blog/post")).toBe("tenant");
  });
  it("classifies every root static segment as something other than tenant", () => {
    for (const seg of ROOT_STATIC_SEGMENTS) {
      expect(routeKind(`/${seg}`)).not.toBe("tenant");
    }
  });
});

describe("footerKind", () => {
  it.each(["/", "/login", "/register", "/terms", "/privacy", "/contact", "/releases", "/releases/tag/v1.0"])(
    "gives %s the platform footer",
    (path) => expect(footerKind(path, false)).toBe("platform"),
  );
  it("gives the CMS no footer", () => {
    expect(footerKind("/admin", false)).toBe("none");
    expect(footerKind("/alice/admin", true)).toBe("none");
  });
  it("never gives a tenant path the owner footer", () => {
    // No profile (as today, and for an unknown username's 404): platform footer.
    expect(footerKind("/alice", false)).toBe("platform");
    expect(footerKind("/alice", true)).toBe("tenant");
    expect(footerKind("/alice/about", false)).not.toBe("legacy-owner");
  });
  it("keeps the legacy footer only on the legacy owner pages", () => {
    expect(footerKind("/about", false)).toBe("legacy-owner");
    expect(footerKind("/", false)).not.toBe("legacy-owner");
  });
});

describe("isBareRoute", () => {
  it("is false for the home page and tenants, true for other platform pages and the CMS", () => {
    expect(isBareRoute("/")).toBe(false);
    expect(isBareRoute("/alice")).toBe(false);
    expect(isBareRoute("/about")).toBe(false);
    for (const p of ["/login", "/register", "/terms", "/privacy", "/contact", "/releases", "/admin", "/alice/admin"]) {
      expect(isBareRoute(p)).toBe(true);
    }
  });
});
