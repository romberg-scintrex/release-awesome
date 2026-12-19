# Footer separation — tasks

Part A is **small and goes first**: it gives the `0014` consent text link
targets. Part B rides with `0015` (tenant-scoped chrome).

## Part A — platform footer (branch `0013`, before `0014`)

- [x] A1. `src/lib/platform.ts`: `PLATFORM_FOOTER_LINKS` (Terms, Privacy, Releases,
      Contact) and the copyright line; `PlatformFooter` renders only from it.
- [x] A2. Test: every `PLATFORM_FOOTER_LINKS[].href` is `/${segment}` for a
      segment in `ROOT_STATIC_SEGMENTS`. (R2.2)
- [x] A3. `routeKind(pathname)` and `footerKind(pathname, hasProfile)` in `lib/routes.ts` (+ unit tests over every
      `ROOT_STATIC_SEGMENTS` entry, `/admin/x`, `/alice`, `/alice/admin`,
      `/alice/blog/post`, `/`). `SiteFrame` uses it instead of its path list. (R3.4)
- [x] A4. Render `PlatformFooter` on `/`, `/login`, `/register`, the platform 404.
      Remove the owner `Footer` from `/`. Verify `/` shows exactly one footer. (R3.1)
- [x] A5. `/register` shows Terms and Privacy links reachable from the form (via the platform footer; `SiteFrame` adds it to bare platform routes). (R5.1)
- [x] A6. Gate: typecheck, lint (13 warnings baseline), test (460), build - the build ran in a copy, because a running `next dev` shares `.next`.

**Done when:** from `/`, `/login`, `/register` you can click through to
`/terms`, `/privacy`, `/contact`, `/releases`, and `/` no longer shows the
owner's name, email or socials in its footer.

### As built (part A)

- `routeKind` has a fourth value, **`legacy`**, for `/about` and `/blog`: the
  operator's old single-owner pages keep the old `Footer` until task 6.4 deletes
  them. Nothing new goes there.
- A tenant path **with no resolved profile gets the platform footer**, never the
  owner's. Today that is *every* tenant path, because `SiteFrame` sits above
  `ProfileProvider` (G24/G25), so tenant portfolios now show the platform footer
  instead of the owner's name and email. That removes the leak but leaves tenants
  without their own footer until part B.
- `PlatformPage` no longer renders a footer; `SiteFrame` adds it once.

## Part B — tenant footer (branch `0015`)

- [ ] B1. `TenantFooter({ profile })`: Profile only, empty field renders nothing,
      links stay under `/:username`. (R4)
- [ ] B2. Test: a profile with empty email/socials renders none of the owner's
      `settings` values (use distinctive owner values as the canary). (R4.2)
- [ ] B3. Delete the old `Footer` and its `settings` fallback; tenant routes pass
      their resolved `Profile`. Closes the footer half of G24.
- [ ] B4. Test: for any tenant path the frame renders `TenantFooter`, never
      `PlatformFooter`, and vice-versa (`routeKind`).

## Ordering

`0013` (A) → `0014` consent (needs R5) → `0015` (B). A does not depend on any
migration.
