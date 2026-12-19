# Footer separation — design

## Modules

```
src/lib/platform.ts                         NEW   PLATFORM_FOOTER: { copyright, links[] }
src/components/Layouts/PlatformFooter/      EDIT  reads PLATFORM_FOOTER only; no props
src/components/Layouts/TenantFooter/        NEW   ({ profile }) - Profile only
src/components/Layouts/Footer/              DELETE after TenantFooter lands (part B)
src/components/Layouts/SiteFrame/           EDIT  picks footer by route kind
```

`lib/platform.ts` is a plain module, not a Provider: nothing in it changes at
runtime and no component fetches it.

```ts
export const PLATFORM_FOOTER_LINKS = [
  { label: "Terms",    href: "/terms" },
  { label: "Privacy",  href: "/privacy" },
  { label: "Releases", href: "/releases" },
  { label: "Contact",  href: "/contact" },
] as const;
```

## Choosing the footer

`SiteFrame` already branches on `pathname`. Replace its ad-hoc "bare" list with
one classifier next to `isTenantSegment` in `lib/routes.ts`:

```ts
type RouteKind = "platform" | "tenant" | "cms" | "legacy";
routeKind(pathname): RouteKind
footerKind(pathname, hasProfile): "none" | "platform" | "legacy-owner" | "tenant"
isBareRoute(pathname): boolean   // platform pages other than "/" render without the navbar
```

- `cms`   → `/admin*` and `/:username/admin*`  → no footer
- `legacy` → `/about`, `/blog`: the operator's old pages, old `Footer`, pending deletion
- `tenant` → first segment passes `isTenantSegment` → `TenantFooter` once a profile
  is resolved; **until then (and for an unknown username's 404) the platform footer**
- `platform` → everything else → `PlatformFooter`

`routeKind` is pure and unit-tested over the full `ROOT_STATIC_SEGMENTS` list plus
sample usernames. One function means the "which footer" rule cannot drift from
"is this a tenant" ([routes.ts](../../../src/lib/routes.ts) already says two copies drift).

## Why not render the footer inside each page

A page that forgets it ships without links - and on `/register` that would put the
consent text on a page with no Terms link. One frame decision, one test.

## Tenant footer

Takes `Profile`, renders only non-empty fields, links under `/${profile.username}`.
`SiteFrame` currently falls back to `useProfile()` context because it sits above
`ProfileProvider` in the root layout (G24/G25). Part B fixes that by giving tenant
routes their own frame (`TenantFrame`, C5); until then `TenantFooter` is only
ever passed a profile that the route actually resolved, and renders nothing if
there is none (never `settings`).

## Risks

- `/` currently relies on the owner `Footer`; removing it changes the homepage.
  Verify visually, and that `/` has exactly one footer.
- Vercel/ISR: `/login`, `/register` stay static; the footer has no data, so no
  change to their rendering mode.
