import { adminPath } from "@/lib/admin/paths";
import type { OwnProfile } from "@/lib/admin/session";

export type AdminAccess =
  | { kind: "signin" }
  | { kind: "redirect"; to: string }
  | { kind: "allow"; own: OwnProfile };

/**
 * Who may open `/:urlUsername/admin`.
 *
 * Only the signed-in user whose own username it is. Anyone else - another
 * tenant, a stale link, a mistyped or non-existent username - is **redirected to
 * their own panel**, not shown a 403/404: a mismatch is usually a stale bookmark,
 * and the redirect leaks nothing, since the data layer scopes every query by the
 * session, never by this URL.
 *
 * The comparison is on the canonical (lower-case) form, so `/Alice/admin`
 * resolves to Alice's own panel at `/alice/admin`.
 */
export function decideAdminAccess(urlUsername: string, own: OwnProfile | null): AdminAccess {
  if (!own) return { kind: "signin" };
  if (urlUsername.trim().toLowerCase() === own.username.toLowerCase()) {
    // Canonical casing: send /Alice/admin to /alice/admin once.
    if (urlUsername !== own.username) return { kind: "redirect", to: adminPath(own.username) };
    return { kind: "allow", own };
  }
  return { kind: "redirect", to: adminPath(own.username) };
}
