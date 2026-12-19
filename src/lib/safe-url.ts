/**
 * Tenant-supplied links.
 *
 * A tenant types their social URLs and email into their own admin panel, and
 * those values are rendered as `href` on a public page. Without a check, a
 * `javascript:` or `data:` URL stored there runs in every visitor's browser. Only
 * what is proven safe is rendered; anything else is dropped, not repaired.
 */

/** The URL itself if it is an absolute http(s) URL, otherwise null. */
export function safeHttpUrl(value: string | null | undefined): string | null {
  const v = (value ?? "").trim();
  if (!v) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const EMAIL_RE = /^[^\s@?&#/\\<>"',;:]+@[^\s@?&#/\\<>"',;:]+\.[^\s@?&#/\\<>"',;:]+$/;

/** The address if it is a plain email (no mailto parameters), otherwise null. */
export function safeEmail(value: string | null | undefined): string | null {
  const v = (value ?? "").trim();
  return EMAIL_RE.test(v) ? v : null;
}

/**
 * A value that is safe to put in an `href`: an absolute http(s) URL, a
 * site-relative path (`/x`, never `//host` or anything with a backslash or a
 * control character), or an in-page `#anchor`. Anything else - `javascript:`,
 * `data:`, a bare word - is null.
 */
export function safeHref(value: string | null | undefined): string | null {
  const v = (value ?? "").trim();
  if (!v) return null;
  if (/[\u0000-\u001f\u007f\\]/.test(v)) return null;
  if (v.startsWith("#")) return /^#[A-Za-z0-9_-]+$/.test(v) ? v : null;
  if (v.startsWith("//")) return null;
  if (v.startsWith("/")) return v;
  return safeHttpUrl(v);
}
