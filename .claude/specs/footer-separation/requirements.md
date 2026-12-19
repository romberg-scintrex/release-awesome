# Footer separation — requirements

> Status: **planned** (2026-12-20). Part A belongs on `0013`, **before** `0014`;
> part B belongs on `0015`. See [tasks.md](./tasks.md).

## Why

The consent text added at registration (ADR-022, branch `0014`) must link to
`/terms`, `/privacy` and `/contact`, and those links must exist on every platform
surface first. Today:

- `PlatformFooter` is a hard-coded component: its copy and link list are typed
  into JSX, and nothing proves the links point at real routes.
- It renders only on `/terms`, `/privacy`, `/contact`, `/releases`. The platform
  homepage `/` still gets the **owner's** `Footer` (no profile → `settings`
  fallback), and `/login` and `/register` have no footer at all, so the consent
  checkbox would sit on a page with nowhere to link from.
- The tenant `Footer` falls back to the owner's `site_settings` whenever a
  profile field is empty, so a new tenant with an empty email shows the owner's
  email (gap G24).

"Static" here means hard-coded; the fix is data-driven, not a runtime fetch.

## Requirements

**R1 — Two footers, two data sources, no crossing.**
1. The platform footer takes **no tenant data and no `site_settings`**. Its
   content comes from one platform config module.
2. The tenant footer takes a `Profile` and nothing else. It never reads
   `site_settings`, `SITE` or `PLATFORM`.
3. A tenant route can never render the platform footer's operator identity as if
   it were the tenant's, and a platform route can never render a tenant's or the
   owner's identity.

**R2 — Platform footer content is one config.**
1. Platform name, copyright line and the link list (Terms, Privacy, Releases,
   Contact) live in a single module and nowhere else.
2. Every link `href` is a root static segment in `ROOT_STATIC_SEGMENTS`; a test
   fails if one is not (so a renamed or removed route cannot leave a dead link).
3. Links are a typed array; adding one is a one-line change plus the route.

**R3 — Where each footer renders.**
1. Platform footer: `/`, `/login`, `/register`, `/terms`, `/privacy`,
   `/contact`, `/releases`, `/releases/tag/*`, and the platform 404.
2. Tenant footer: `/:username` and its child routes (`about`, `blog`, `contact`).
3. No footer: `/:username/admin` and `/admin*` (the CMS).
4. The choice is made once, from the path via `isTenantSegment`, in the frame -
   not per page.

**R4 — Tenant footer is the tenant's own data.**
1. Name, description, email and socials come from the tenant's `Profile`.
2. An empty field **renders nothing** - it does not fall back to anyone else's.
3. Its links stay inside `/:username/...`.
4. A small "Powered by <platform>" link to `/` is allowed; it is a link, not data.

**R5 — The consent links are reachable (blocks `0014`).**
1. `/register` shows the platform footer (or at minimum the Terms and Privacy
   links) so the consent text has link targets that exist.
2. The consent text's own links use the same config as the footer (R2.1).

## Out of scope

Tenant navbar, command palette, hero and metadata (C5 / H6). Any admin-editable
platform footer: the platform footer is code, not content, and has no admin.
