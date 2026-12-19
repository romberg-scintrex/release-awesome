/**
 * The only place that builds a CMS URL.
 *
 * The admin lives at `/:username/admin` (ADR-021). A hand-written "/admin/..."
 * literal anywhere else is a bug: it either 404s or lands on the redirect stub.
 * `src/lib/admin/paths.test.ts` fails if one appears in the CMS pages.
 *
 * The username in a URL is an *address*, never authority: the admin layout
 * compares it with the signed-in user's own username and redirects on a
 * mismatch, and every query is scoped by the session, not by this string.
 */

const USERNAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** `/bob/admin` or `/bob/admin/projects/new`. `sub` is "" or starts with "/". */
export function adminPath(username: string, sub = ""): string {
  const u = username.trim().toLowerCase();
  // An unusable username must not become a path segment (`../`, `?x=`, spaces).
  if (!USERNAME_RE.test(u)) return "/admin";
  if (sub && !sub.startsWith("/")) sub = `/${sub}`;
  return `/${u}/admin${sub}`;
}

/** Splits `/bob/admin/projects/3` into `{ username: "bob", sub: "/projects/3" }`. */
export function parseAdminPath(pathname: string): { username: string; sub: string } | null {
  const m = /^\/([^/]+)\/admin(\/.*)?$/.exec(pathname);
  if (!m) return null;
  return { username: m[1], sub: m[2] ?? "" };
}

/**
 * A sub-path built from untrusted URL segments (the legacy `/admin/...` stub).
 *
 * Each segment is decoded once, dropped if it is empty, `.` or `..` (which a
 * browser or server would resolve into a different path), or malformed, and the
 * rest are re-encoded, so `?`, `#` and `/` inside a segment stay inert text.
 */
export function subPathFromSegments(segments: string[]): string {
  return segments
    .flatMap((seg) => {
      let decoded: string;
      try {
        decoded = decodeURIComponent(seg);
      } catch {
        return [];
      }
      if (decoded === "" || decoded === "." || decoded === "..") return [];
      return [`/${encodeURIComponent(decoded)}`];
    })
    .join("");
}
