/**
 * Every static path segment at the root of the site.
 *
 * `/:username` is a top-level dynamic segment, so this list is what separates
 * "a tenant" from "a platform page" when reading a pathname. It exists in one
 * place because two copies of it drift, and a drifted copy means either a
 * platform page treated as a username or - worse - a tenant whose portfolio is
 * shadowed by a route and can never be served.
 *
 * Every entry here MUST also be present in `reserved_usernames`
 * (supabase/migrations/0006_platform_signup.sql). src/lib/routes.test.ts
 * asserts that, so adding a root route without reserving the name fails CI
 * rather than quietly breaking one tenant.
 */
export const ROOT_STATIC_SEGMENTS = [
  // "about" and "blog" are no longer pages (the operator's pre-multi-tenant
  // /about and /blog were deleted), but they stay reserved: a tenant must not
  // be able to claim a name that used to be, and may again be, a platform page.
  "about",
  "admin",
  "api",
  "blog",
  "contact",
  "login",
  "privacy",
  "register",
  "releases",
  "terms",
] as const;

/** True when the first path segment names a tenant rather than a platform page. */
export function isTenantSegment(segment: string): boolean {
  if (!segment) return false;
  if (segment.startsWith("_")) return false; // _next and friends
  return !(ROOT_STATIC_SEGMENTS as readonly string[]).includes(segment);
}

// ─── Which chrome a path gets ───────────────────────────────────────────────

export type RouteKind =
  /** The CMS: no public chrome, no footer. */
  | "cms"
  /** The platform itself: home, auth, legal, contact, releases. */
  | "platform"
  /** A tenant portfolio, `/:username/...`. */
  | "tenant";

/**
 * Classifies a pathname. Pure, and the one place that decides it - `SiteFrame`
 * must not keep a second list of paths, because two copies drift (see the note
 * at the top of this file).
 */
export function routeKind(pathname: string): RouteKind {
  const [first = "", second = ""] = pathname.split("/").filter(Boolean);
  if (first === "") return "platform";
  if (first === "admin") return "cms";
  if (!isTenantSegment(first)) return "platform";
  // /:username/admin is the CMS once it moves under the username (ADR-021).
  return second === "admin" ? "cms" : "tenant";
}

export type FooterKind = "none" | "platform" | "tenant";

/**
 * Which footer a path gets.
 *
 * `tenant` means "the tenant layout renders it": `TenantFooter` is mounted in
 * `(portfolio)/[username]/layout.tsx`, which is the only place that holds the
 * resolved `Profile`. `SiteFrame` sits above that layout and never has one, so
 * it renders nothing for a tenant path - it must not stand in for the tenant
 * with the platform's or the owner's data. An unknown username never reaches
 * that layout; the root 404 renders the platform footer for it.
 */
export function footerKind(pathname: string): FooterKind {
  switch (routeKind(pathname)) {
    case "cms":
      return "none";
    case "tenant":
      return "tenant";
    case "platform":
      return "platform";
  }
}

/**
 * Platform pages other than the home page render without the portfolio navbar,
 * cursor and palette: sign-in, registration, the legal pages, contact and
 * releases are self-contained and link to each other.
 */
export function isBareRoute(pathname: string): boolean {
  const kind = routeKind(pathname);
  return kind === "cms" || (kind === "platform" && pathname !== "/");
}
