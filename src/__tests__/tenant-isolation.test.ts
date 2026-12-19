/**
 * Invariant: nothing a tenant's portfolio renders may import the platform
 * owner's identity. A tenant page that did would show one person's name, photos
 * or links on another person's site, and nothing at runtime would report it.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return walk(p);
    return /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f) && !f.endsWith(".bak") ? [p] : [];
  });
}

// Files and folders that render a tenant's portfolio.
const TENANT_SURFACE = [
  ...walk("src/app/(portfolio)"),
  ...walk("src/components/Fragments/HeroMobile"),
  ...walk("src/components/Fragments/HeroOverlay"),
  ...walk("src/components/Fragments/MaskReveal"),
  ...walk("src/components/Fragments/RoleTicker"),
  ...walk("src/components/Layouts/HeroSection"),
  ...walk("src/components/Layouts/TenantFooter"),
  ...walk("src/components/Elements/CommandPalette"),
  "src/components/Fragments/ScrollyTelling/index.tsx",
  "src/lib/admin/queries.ts",
  "src/lib/hero.ts",
  "src/lib/palette.ts",
  "src/lib/tenant-meta.ts",
];

// Symbols and assets that are the owner's, not the platform's or the tenant's.
const FORBIDDEN: [string, RegExp][] = [
  ["SettingsProvider / useSettings", /SettingsProvider|useSettings\b/],
  ["getSettings (the owner's site_settings)", /\bgetSettings\b/],
  ["TEXT_LINE1/2 (the owner's marquee)", /\bTEXT_LINE[12]\b/],
  ["ROLES (the owner's role list)", /\bROLES\b/],
  ["defaultSlides / lib/default (the owner's seed data)", /defaultSlides|@\/lib\/default/],
  ["the owner's hero photographs", /\/images\/p[23]\./],
  ["the owner's CV", /["'`]\/cv\.pdf["'`]/],
  ["the owner's handle", /dimasyudhana|Gregorius/i],
  // SITE is the operator's personal identity (name, role, email, links). The
  // platform's own name and URL are PLATFORM; a tenant must never read SITE.
  ["SITE (the owner's identity constants)", /\bSITE\b/],
  ["the owner's portrait", /images\/avatar\.png/],
  ["the owner's timeline", /@\/components\/Fragments\/Timeline|\btimeline\b.*@\/lib\/default/],
  ["the owner's skills chip", /Go · NextJS/],
];

describe("tenant surface is free of the owner's identity", () => {
  it("covers a non-trivial set of files", () => {
    expect(TENANT_SURFACE.length).toBeGreaterThan(10);
  });

  it.each(FORBIDDEN)("does not use %s", (_label, pattern) => {
    const offenders = TENANT_SURFACE.filter((f) => {
      // Comments may name what was removed; only code counts.
      const code = readFileSync(f, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|[^:])\/\/.*$/gm, "$1");
      return pattern.test(code);
    });
    expect(offenders).toEqual([]);
  });
});
