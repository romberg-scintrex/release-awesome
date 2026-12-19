import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { adminPath, parseAdminPath, subPathFromSegments } from "./paths";
import { safeInternalPath } from "@/lib/safe-redirect";

const USERNAME = fc
  .stringMatching(/^[a-z0-9]{1,8}(-[a-z0-9]{1,8}){0,3}$/)
  .filter((s) => s.length >= 3);

describe("adminPath", () => {
  it("builds /:username/admin[/sub]", () => {
    expect(adminPath("bob")).toBe("/bob/admin");
    expect(adminPath("bob", "/projects/new")).toBe("/bob/admin/projects/new");
    expect(adminPath("bob", "projects")).toBe("/bob/admin/projects");
  });

  it("canonicalises case", () => {
    expect(adminPath("Bob")).toBe("/bob/admin");
  });

  it("P5: is always /${u}/admin${s}, and safeInternalPath accepts it", () => {
    fc.assert(
      fc.property(USERNAME, fc.constantFrom("", "/projects", "/blog/new", "/tools/abc-123"), (u, s) => {
        const p = adminPath(u, s);
        expect(p).toBe(`/${u}/admin${s}`);
        expect(safeInternalPath(p, "/FALLBACK")).toBe(p);
      }),
      { numRuns: 100 },
    );
  });

  it.each(["", "..", "../x", "a/b", "a?b=1", "a#b", "a b", "/evil", "x\\y", "-a", "a--b"])(
    "never turns %j into a path segment",
    (bad) => {
      const p = adminPath(bad, "/projects");
      expect(p).toBe("/admin"); // the safe entry point, which redirects to the session's own panel
    },
  );
});

describe("parseAdminPath", () => {
  it("round-trips adminPath", () => {
    expect(parseAdminPath("/bob/admin")).toEqual({ username: "bob", sub: "" });
    expect(parseAdminPath("/bob/admin/projects/3")).toEqual({ username: "bob", sub: "/projects/3" });
  });
  it("is null for anything else", () => {
    for (const p of ["/", "/bob", "/bob/about", "/admin", "/admin/projects", "/bob/administrator"]) {
      expect(parseAdminPath(p)).toBeNull();
    }
  });
});

// ─── The structural guards ──────────────────────────────────────────────────

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return walk(p);
    return /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f) ? [p] : [];
  });
}

function code(file: string): string {
  return readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

describe("no hand-written CMS URLs", () => {
  // A literal "/admin/..." is a path that is not under the username. The only
  // allowed literal is the bare entry point "/admin" (redirect target/fallback).
  const FILES = [
    ...walk("src/app/(portfolio)/[username]/admin"),
    ...walk("src/components/Fragments").filter((f) => /(Tool|Project|Blog)(Form|RowActions)/.test(f)),
    ...walk("src/components/Layouts/AdminNavbar"),
    ...walk("src/components/Layouts/AdminSettings"),
    "src/app/admin/action.ts",
  ];

  it("covers the CMS", () => {
    expect(FILES.length).toBeGreaterThan(15);
  });

  it("has no \"/admin/<something>\" string literal", () => {
    const offenders = FILES.filter((f) => /["'`]\/admin\/[A-Za-z]/.test(code(f)));
    expect(offenders).toEqual([]);
  });
});

describe("P7: nothing in lib/admin scopes data by a username argument", () => {
  // Every query takes its scope from the session. A function with a `username`
  // parameter would make "whose data" a property of the request, i.e. spoofable.
  const SCOPED = ["src/lib/admin/queries.ts", "src/app/admin/action.ts"];

  it.each(SCOPED)("%s exports no function taking username/userId from the caller", (file) => {
    const src = code(file);
    const exported = [...src.matchAll(/export\s+(?:async\s+)?function\s+(\w+)\s*\(([^)]*)\)/g)];
    const offenders = exported
      .filter(([, , args]) => /\b(username|userId|user_id|ownerId)\b/.test(args))
      .map(([, name]) => name);
    expect(offenders).toEqual([]);
  });
});

describe("subPathFromSegments", () => {
  it("joins ordinary segments", () => {
    expect(subPathFromSegments(["projects", "new"])).toBe("/projects/new");
  });
  it("drops . and .. in any encoding, so the path cannot climb out", () => {
    expect(subPathFromSegments(["..", "bob"])).toBe("/bob");
    expect(subPathFromSegments(["%2e%2e", "bob"])).toBe("/bob");
    expect(subPathFromSegments([".", "x", ".."])).toBe("/x");
  });
  it("keeps ? # and / inert inside a segment", () => {
    expect(subPathFromSegments(["a?b#c", "d%2Fe"])).toBe("/a%3Fb%23c/d%2Fe");
  });
  it("ignores a malformed escape instead of throwing", () => {
    expect(subPathFromSegments(["%E0%A4%A", "ok"])).toBe("/ok");
  });
  it("P: never yields // or a dot segment, for any input", () => {
    fc.assert(
      fc.property(fc.array(fc.string(), { maxLength: 6 }), (segs) => {
        const out = subPathFromSegments(segs);
        expect(out).not.toContain("//");
        expect(out.split("/")).not.toContain("..");
        expect(out.split("/")).not.toContain(".");
        expect(out === "" || out.startsWith("/")).toBe(true);
      }),
      { numRuns: 200 },
    );
  });
});
