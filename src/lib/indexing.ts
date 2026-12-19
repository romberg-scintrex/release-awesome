import type { Profile } from "@/lib/types";

/**
 * Whether a portfolio should be offered to search engines (requirement 2.5).
 *
 * Open signup means anyone can claim a username, and there is no review (ADR-020),
 * so an account that has not put anything on its page yet - or a squatter or spam
 * account that never will - must not be indexed or listed anywhere. A portfolio
 * becomes indexable once its owner has set a name of their own **and** published
 * at least one item.
 */

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

/** The part of an email before the `@`. */
function localPart(email: string | null | undefined): string {
  const e = email ?? "";
  const at = e.lastIndexOf("@");
  return at > 0 ? e.slice(0, at) : "";
}

/**
 * True when the name is empty or is the default registration used to write for
 * accounts that gave none - the email's local part (see `handle_new_user()`).
 * `profiles.email` is that address at creation. It is a heuristic: an owner who
 * edits their contact email later can make it miss, which only ever errs towards
 * indexing, never towards hiding a real portfolio.
 */
export function hasDefaultName(p: Pick<Profile, "name" | "email">): boolean {
  const name = norm(p.name);
  return name === "" || name === norm(localPart(p.email));
}

/**
 * @param publishedItems the number of published projects, posts, tools, scenes and
 *   testimonials, or `null` when it could not be read. `null` is treated as
 *   indexable: a database hiccup must not deindex a real portfolio, and an empty
 *   one is caught on the next successful read.
 */
export function isIndexable(
  profile: Pick<Profile, "name" | "email" | "status">,
  publishedItems: number | null,
): boolean {
  if (profile.status !== "approved") return false;
  if (publishedItems === null) return true;
  return !hasDefaultName(profile) && publishedItems > 0;
}
