# Current State

Baseline: branch **`development`**, HEAD `2abae0c` — **`0010` is merged**, so
the multi-tenant tenant surface is now live on this branch. Verified 2026-11-01
by reading the tree and running the full gate.

> Re-verify before trusting this file. `git log --oneline -1` should print
> `2abae0c`. If it does not, the gaps below may already be closed.

---

## Updates since this baseline (branches `0012`, `0013`)

Dated 2026-12-20. The sections below still describe the 2026-11-01 baseline;
read this block first for what has moved.

| Branch | Delivered | Where it stands |
|--------|-----------|-----------------|
| `0012` security-lockdown | Migration `0007_security_lockdown.sql`: every INSERT/UPDATE/DELETE/ALL policy and the client write grants on `site_settings` and `posts` removed; `posts_select` narrowed to `published = true`; trigger `profiles_protect_columns` blocks `authenticated`/`anon` from changing `profiles.id`, `username`, `status` (error `PROFILE_COLUMN_PROTECTED: <col>`, errcode `42501`). SQL test: `supabase/tests/0007_security_lockdown.test.sql`. | **Applied to production** and verified (policies = two SELECTs; trigger enabled). Merged to `development` (PR #58). |
| `0013` legal-pages-contact | Platform pages `/terms`, `/privacy`, `/contact` with their own shell (`PlatformPage`) and `PlatformFooter`; `SiteFrame` renders them bare. `/contact` is now the **administrator** form (topic select, allow-list in `lib/contact-topics.ts`, re-validated in `/api/contact`) and shows "unavailable" when `CONTACT_TO_EMAIL`/`CONTACT_FROM_EMAIL`/`RESEND_API_KEY` is unset. `/releases` and `/releases/tag/:version` ([ADR-026](decisions.md)); migration `0008_reserve_releases.sql`. | In the working tree, not yet merged. **`0008` is not applied to production** - run its precheck first. |

Branch `0014` (instant-signup-consent) adds, in the working tree and **not applied to
production**:

- Migration **`0009_instant_access.sql`** (renumbered: `0007` lockdown, `0008`
  reserve `releases`). `status` becomes `approved | suspended` with default `approved`
  (`pending`→`approved`, `rejected`→`suspended`); `profiles.consented_at` and
  `consent_version`; `handle_new_user()` raises `CONSENT_REQUIRED` unless the signup
  metadata has `consent = "true"` and a `YYYY-MM-DD` version, and inserts live
  profiles with the consent record; `profiles_protect_columns()` also protects the
  two consent columns. SQL test `supabase/tests/0009_instant_access.test.sql`.
- `/api/register` requires `consent === true` (the version is the server's,
  `CONSENT_VERSION` in `lib/legal.ts`) and returns the `username` the trigger wrote;
  `RegisterForm` has a `ConsentCheckbox` and a disabled submit until ticked.
- `PendingNotice` is replaced by `SuspendedNotice` (shown only when suspended); the
  "reviewed by a person" copy is gone from `/register` and the platform home.
- `ProfileStatus` is `"approved" | "suspended"` and `toProfileStatus` fails closed to
  `suspended`.
- Not done here, by design: moving the CMS to `/:username/admin` (0016 - after
  registration the form still goes to `/admin`), re-consent for existing accounts
  (0019; existing rows keep `consented_at` NULL), account deletion (0018).
- **Before applying `0009` to production:** run its precheck (it makes every still-
  `pending` profile live at once), apply on a Supabase branch first, and note that a
  user created without consent metadata - including from the dashboard - is refused.
  *Confirm email* must be off in Auth (C3) or new tenants cannot sign in.

Branch `0022` (signup-abuse-controls) - **no migration**. The replacement for human review
(ADR-020, G36):

- `lib/indexing.ts`: a portfolio is indexable only when approved, with a name other than the
  email-local-part default, **and** >= 1 published item (projects, posts, tools, testimonials or
  About scenes). An unreadable count counts as indexable, so a database blip never deindexes a
  real portfolio. The default-name check is a heuristic on `profiles.email`.
- Tenant layout adds `robots: noindex,nofollow` to non-indexable portfolios.
- `app/robots.ts` (blocks `/api/`, `/admin`, `/*/admin`, `/login`; deliberately not the portfolios, so
  their noindex tag can be read) and `app/sitemap.ts` (platform pages + indexable portfolios and
  their published posts; `revalidate = 3600`; reads are four bulk queries, capped at 5000 rows each).
- **Homepage showcase fixed:** it listed the newest *approved* profiles, so an empty or squatted
  account got a free link from the platform's front page. It now uses `getIndexableProfiles`.
- `steering/takedown.md`: the suspend / remove procedures and what each does not do.

Branch `0023` (five planned branches in one: 0026 tools-vs-techstack, 0027 legacy-cleanup,
0028 real-rate-limiting, 0029 hero-3d-asset, 0030 docs-and-coverage). **Two migrations,
both manual.** Numbering note: the unmerged job-recommendations spec (commit 8e39d3e) planned
`0010`; it must be renumbered when it lands.

- **`0010_tools_surface.sql`** (ADR-029, G22): `tools.surface`, additive, one-time guarded
  backfill. Safe to apply after deploy; the code infers the column when absent. S6 (the
  embedded-tools production CSP check) is still open: it needs a published embedded tool, and
  production has none.
- **`0011_drop_legacy_tables.sql`** (ADR-030): DESTRUCTIVE. Drops `posts` and `site_settings`.
  Deploy first, read its header, apply on a branch before production. Not applied by anyone yet.
  After it, `supabase/tests/0007_*` no longer applies.
- **Deleted:** `/about`, `/blog`, old `Footer`, `Timeline`, `Layouts/Contact`, `ContactInfo`
  (async half), `lib/default.ts`, `notify-client`, the single-owner read layer, `Post`/`PostInput`,
  `getListPosts`/`getPostById`, `reorderEntities("posts")`, the `.bak` files and `coverage.out`.
  `routeKind` has no `legacy` kind and `footerKind` no `legacy-owner`.
- **Rate limiting** (ADR-028): shared via Upstash REST when `UPSTASH_REDIS_REST_*` /
  `KV_REST_API_*` are set; in-memory otherwise and on any Redis failure. **Without the env vars
  production is unchanged** - set them to get the guarantee.
- **Hero asset (M5):** the 78 MB `barong.glb` is gitignored (`/public/models/`), so it was never
  committed. `gltf-transform optimize` (meshopt, WebP, 2048 px, simplify 0.001) makes it 1.73 MB
  (`public/models/barong-opt.glb`, also gitignored) - **not visually checked**, and not uploaded to
  Storage (a production write). **M6 (the 3D hero itself) is not built**: no R3F dependency, spec
  re-baseline noted in `landing-3d-experience/tasks.md`.
- **README** rewritten; `SetupNotice` no longer sends operators to `0001_init` + `seed.sql`.
  `supabase/seed.sql` is marked stale (it predates multi-tenancy).
- **Coverage** (G8): excludes cut from ~40 entries to tests, types, Next entry points and WebGL.
  Lines coverage went from 56.9% (inflated) to **47.8%**. `src/proxy.ts` (the auth/route guard) is 0%.

Branch `0024` (chore-small-fixes: S1, S2, S4, S7). S1 (dashboard counts, 0021), S2 (`notify-client`
deleted, 0023) and S4 (`.bak`, `coverage.out`, 0023) were already done by earlier branches. New here
(S7): removed `class-variance-authority`, `autoprefixer`, `tailwindcss-animate`, and the dead
`TELEGRAM_*` lines in `.env.local.example` (nothing reads them). No migration, no behaviour change.

Branch `0025` (about-sections, ADR-031, `specs/about-sections`): **one migration, `0012_about_entries.sql`,
not applied by anyone yet.** About admin is now a two-child menu group: Section 1 = scenes (`/about`),
Section 2 = experience and education (`/about/section-2`, table `about_entries`). The public About page
shows section 2 only when an entry is published. Adds `HelpTip` tooltips, a guide panel and tours for both
pages. Safe to deploy before the migration (queries return empty; the indexing count treats the table as
optional). The SQL test passes on PGlite with stand-in auth, **not on Supabase**; no browser check was done.
- **Still the operator's:** enable Supabase CAPTCHA; the rate limiter remains per-instance (ADR-011).
- Not done: a per-portfolio `lastModified` beyond the profile's, a sitemap index for > 5000
  tenants, and any automated detection of spam content.

Branch `0021` (tenant-onboarding), part 2 - **no migration**. Remaining items of
`instant-tenant-portfolio` group 6, plus leaks found while doing them:

- **Leaks fixed on the tenant About page** (found by reading it, not by the isolation test):
  every tenant's `/:username/about` rendered the **operator's Timeline** (`lib/default`),
  a hard-coded skills chip ("Go · NextJS · Docker"), the background word "ENGINEER", and
  fell back to `/images/avatar.png`, **a photograph of the operator**, as the portrait.
  Now: no timeline, no chip, no stock portrait; no scenes -> a plain "About <name>" with the
  bio. `tenant-isolation.test.ts` forbids those patterns and now also scans
  `ScrollyTelling` and `lib/admin/queries.ts`.
- **Admin settings fallback fixed:** `getSettingsForAdmin()` returned `defaultSettings`
  (the operator's name, **email** and links) when the profile read failed; saving that form
  would have written them into the tenant's profile. It now returns a blank form.
- About scenes admin (`/:username/admin/about`): create/edit/delete/publish, at most 3
  (`MAX_ABOUT_SCENES`, the About page renders three), validated server-side. A scene's
  button link is rendered into an `href`, so it is checked on write (`safeHref`) and again
  at render. Add-time limit is enforced in the action, not only the UI.
- Dashboard shows the tenant's real counts (`getDashboardCounts`, `head:true`, scoped by
  `user_id`) and a first-run checklist (`lib/admin/checklist.ts`) that hides when complete.
- **Display name asked at registration** (decision for the 0020 finding): `/api/register`
  requires `name` (<= 80, no `<>`/control chars) and passes it in the signUp metadata, which
  `handle_new_user()` already reads - no migration. **Accounts created before this still have
  the email's local part as their name**; the checklist's first item flags it.
- Task 6.2 (settings fields that cannot persist) was already done: `SettingsInput` carries
  only persisted fields. Task 6.5 / G22 (tools vs tech-stack) is branch 0026.

Branch `0021` (tenant-onboarding), part 1 - in the working tree, **no migration**. Guided
tour of the admin with **driver.js** (new dependency, MIT, no runtime deps):

- `Guide` button in the admin sidebar replays the tour for the current page; the dashboard
  tour also opens once per username per browser (`localStorage admin-tour-seen:<username>`).
- Copy and routing are pure data in `lib/admin/tours.ts`; steps point at `data-tour="..."`
  attributes on the menu items, list/row buttons, forms, settings cards and account cards.
  A step whose element is absent is skipped. `tours.test.ts` fails if a tour names a
  `data-tour` id that no markup carries, so renaming a button cannot silently break it.
- driver.js renders descriptions as HTML: tour copy is static text only, never tenant data
  (a test rejects `<`/`>`). CSP already allows its inline styles (`style-src 'unsafe-inline'`).
- Not shown on the consent prompt (the panel is not mounted there).
- Still to do in 0021: real dashboard counts, About-scenes admin, first-run checklist,
  and the profile-name default (see 0020 note).

Branch `0020` (tenant-metadata-og) - in the working tree, **no migration**. Link
previews and JSON-LD use only the tenant's own data (G27):

- `lib/tenant-meta.ts` builds title, description, `openGraph`, Twitter card and the
  Person JSON-LD from the `Profile` and `PLATFORM`; no `SITE`, no default role
  ("Software Engineer"), no owner image. An empty role is omitted; an empty description
  becomes "<name>'s portfolio on <platform>". Social links and email in JSON-LD are
  validated (`safeHttpUrl` / `safeEmail`).
- Per-tenant card: `(portfolio)/[username]/(site)/opengraph-image.tsx` (name, role,
  address). An unknown or suspended username gets the platform card, same status.
- **The root `opengraph-image.tsx` was the operator's card** and every tenant and
  platform page inherited it. It is now the platform's. The legacy `/about` and `/blog`
  therefore lose the operator's card until they are deleted.
- Page titles are short ("Blog"); the layout template adds the name. They used to read
  "Alice - Blog - Alice".
- `tenant-isolation.test.ts` now forbids the `SITE` identifier in the tenant tree.
- **Open, needs a decision (not changed here):** `handle_new_user()` defaults a profile's
  `name` to the **email local part** when none is given, and that value is now the
  public title, preview and JSON-LD name of every tenant who never edits it. Verified
  on a live tenant. Options: default to the username, or ask for a name at signup (0021).
- `noindex` for empty portfolios stays in 0022 (H8).

Branch `0019` (reconsent-gate) - in the working tree, **no migration**. Accounts whose
`consent_version` is NULL (everything registered before `0009`, including the
operator's own) or differs from `CONSENT_VERSION` see only a blocking prompt in
`/:username/admin` (ADR-022, requirement 8.8):

- `needsConsent` (`lib/consent.ts`); the admin layout renders `ConsentGate` *instead of*
  the panel, so pages are never mounted. Offered: accept, `/terms`, `/privacy`,
  `/contact`, Delete account, Sign out.
- `acceptConsent(true)` writes `consented_at` / `consent_version` with the **service
  role** (the columns are trigger-protected from tenants); the version is the server's.
- **Scope of the gate: the UI.** Server Actions and RLS are not consent-gated, so a
  determined user can still call a mutation directly. That is a deliberate limit, not
  an oversight; making mutations refuse would add a profile read to every action.
- Needs `SUPABASE_SERVICE_ROLE_KEY` on the deployment; without it the prompt reports
  that consent can't be recorded and the account stays gated.
- **On deploy, every existing account is gated once**, including yours.
- Bumping `CONSENT_VERSION` re-gates everyone: change it only when the text changes.

Branch `0018` (account-deletion) - in the working tree, **no migration**. First code
that destroys user data (ADR-023):

- `deleteOwnAccount({confirmUsername, password})` takes no account id: session user ->
  username match -> fresh-client password check -> purge `{uid}/**` from the media bucket
  -> `auth.admin.deleteUser` (FKs cascade) -> sign out + revalidate. Storage first, so a
  failure leaves a retryable account, not ownerless public files.
- Danger zone with the confirmation dialog on `/:username/admin/account`; absent
  `SUPABASE_SERVICE_ROLE_KEY` -> a pointer to `/contact`, never a weaker delete.
- **Never run against production.** Unit tests use injected deps and a fake bucket; the
  cascade is tested in PGlite. The real flow (task 10.8) needs a Supabase **branch**.
- Spec: `.claude/specs/account-deletion/tasks.md`.

Branch `0017` (account-recovery) - in the working tree, **no migration**; needs
Supabase **project settings** (ADR-027, `supabase/email-templates/README.md`):

- `/login/recover` (email -> OTP -> new password), `POST /api/auth/recover`, and
  `/:username/admin/account` (change password with a reauthentication code, change
  email with code(s)). Templates are code-only, in `supabase/email-templates/`.
- The OTP guarantees hold only with *Secure password change* and *Secure email change*
  ON in the dashboard. Not verifiable from the repo; **untested against real Auth**
  (needs a Supabase branch, not production).
- Spec: `.claude/specs/account-recovery/`.

Branch `0016` (admin-under-username) - in the working tree, **no migration, no production
step**. The CMS moves from `/admin/*` to `/:username/admin/*` (ADR-021):

- Files: `src/app/(portfolio)/[username]/admin/**`. The tenant public pages moved into the
  route group `[username]/(site)/` (URLs unchanged; `routeKind`/`footerKind` unchanged).
- Guard: `lib/admin/guard.ts` `decideAdminAccess(urlUsername, own)`; the admin layout
  redirects a signed-in user whose URL username differs (case, unknown name included) to
  their own panel, and a signed-out visitor to `/login`. Data stays session-scoped; no
  query or action takes a username (`lib/admin/paths.test.ts` P7).
- `/admin` and `/admin/<anything>` remain as redirect stubs to the caller's own panel;
  `.`/`..` segments are dropped. `/admin/login` still redirects to `/login`.
- Links are built with `adminPath(username, sub)`; a test forbids hand-written
  `/admin/<x>` literals in CMS files. Forms take a required `username` prop.
- Known gaps: dashboard stats are still hard-coded (0021); no integration test of two
  real users (needs a Supabase branch); no browser check of the signed-in flow yet.

Branch `0015` (tenant-scoped-chrome) - in the working tree, **no migration, no production
step**. It removes the platform owner's identity from everything a tenant portfolio
renders (G24, G25, G26):

- Hero (`HeroSection`, `MaskReveal`, `HeroMobile`, `HeroOverlay`) takes a **required**
  `Profile`. Name, roles (split from `profile.role`), marquee lines, socials and CV are
  the tenant's, validated by `lib/safe-url.ts`; an unset value renders nothing. The
  owner's `/images/p2,p3` fallbacks, `/cv.pdf` default and the `ROLES`/`TEXT_LINE1/2`
  constants are deleted. With no hero images the desktop hero is a plain stage under
  the name instead of the WebGL scene (`hasWebGlHero`).
- `CommandPalette` is props-driven (`username`, `contact`) and reads no global state.
  The tenant layout renders it with that tenant's `paletteContact(profile)`;
  `SiteFrame` renders the platform one only on platform and legacy pages.
- The tenant home's writing section is the tenant's own published posts
  (`blogsToSlides`) and is omitted when there are none; `defaultSlides` is no longer
  imported. Hero image preloads exist only when the tenant has both layers.
- `SettingsProvider`/`useSettings` are deleted. The root layout still calls
  `getSettings()` solely to feed the legacy `/about` and `/blog` footer.
- "View work" linked to `/projects` (a root path that is not a route, so it 404'd as a
  tenant); it now goes to `/:username/tools`.
- Guard: `src/__tests__/tenant-isolation.test.ts` fails if any tenant-surface file
  references the owner's settings, constants, seed data, photographs, CV or handle.
- **Still the owner's, on purpose, for later:** tenant `generateMetadata` falls back to
  `SITE.description` and sets `siteName: SITE.name`, and there is no per-tenant
  `opengraph-image` - that is `0020`. The tenant Navbar still derives links from the
  path. The CMS is still at `/admin` (`0016`).

New gaps and status changes:

- **G56 — ✅ FIXED 2026-12-20.** Legacy `site_settings`/`posts` were writable by
  any authenticated user (a tenant could deface the owner's site). Closed by `0007`.
- **G37 — ✅ FIXED 2026-12-20.** A tenant could update their own `status` and
  `username` via the anon key. Closed by the `0007` trigger. The operator can
  still change `status` (service role / SQL editor).
- **G57 — OPEN. `0005` fails on the `tools` upgrade path.** The index near line
  346 references `tools.user_id` before line ~384 adds the column, so replaying
  the migrations on a fresh or throwaway project errors with
  `column "user_id" does not exist`. Production is unaffected (already applied),
  and `0005` must **not** be edited in place. Fix by a corrective migration or by
  reordering in a branch-only baseline; until then, test environments cannot be
  built by replaying `0001`-`0007`.
- **Legal text is a draft.** `/terms` and `/privacy` carry a visible draft notice
  while `LEGAL_REVIEWED = false` in `src/lib/legal.ts`. The repo asserts no legal
  compliance. They describe only what exists today: no deletion or password-reset
  promise until those ship. `CONSENT_VERSION` is defined for the consent branch.
- **Footers: separated.** `PlatformFooter` reads one config
  (`src/lib/platform.ts`) and is rendered by `PlatformShell` on every platform
  route; `TenantFooter` is built from the tenant's `Profile` only (empty field =
  nothing, links validated) and mounted in the tenant layout; the owner `Footer`
  survives only on legacy `/about` and `/blog`. `routeKind`/`footerKind` in
  `lib/routes.ts` decide. The tenant navbar, palette and hero still use owner
  data (G24/G25) - that is `0015`. See
  [`specs/footer-separation`](../specs/footer-separation/tasks.md).
- **Migration numbering:** `0007` and `0008` are taken. Any plan that said `0007`
  or `0008` for instant-access / job-recommendations now means `0009` / `0010`.
- Lint is now **13 warnings** (not 8), unchanged by `0013`; all pre-existing.

Route inventory delta: `/contact` is now dynamic (`ƒ`) and platform-owned;
added static `/terms`, `/privacy`, `/releases`, and `/releases/tag/[version]`
(SSG from the release log, unknown tags 404).

---

## Build health

**Green as of 2026-11-01**, on `development` @ `efa8456`, after `npm install`
and `rm -rf .next`.

| Command | Result |
|---------|--------|
| `npm run typecheck` | ✅ clean |
| `npm run lint` | ✅ 0 errors, 8 warnings |
| `npm run test` | ✅ **10 files, 147 tests passing** |
| `npm run build` | ✅ succeeds, 13 static pages |

Baseline for measuring regressions:

| Metric | Value |
|--------|-------|
| Test files / tests | 19 / 290 |
| Lint errors / warnings | 0 / 9 |
| `.next/static/chunks` | 2.3 MB raw · 616.9 KB gzipped · 33 chunks |

The ninth lint warning came in with `0010`: `@next/next/no-img-element` at
`src/app/(portfolio)/[username]/blog/page.tsx:77`.

> `next build` in Next.js 16 **no longer prints per-route JS size** — the route
> table shows only Revalidate and Expire. Bundle deltas must be measured from
> `.next/static/chunks`, as above.

### A build flake to recognise, not chase

Observed once on 2026-11-01, immediately after a `vitest` run in the same shell:

```
Error: Turbopack build failed with 12 errors:
Error while looking up import map: next/font/google queries have exactly one entry
```

**Not reproducible.** Three consecutive builds straight afterwards, including
one after `rm -rf .next`, all compiled cleanly, and the only file changed
between the failing and passing runs was a test file the build does not read.
Treat it as a transient Turbopack font-loader cache fault: re-run the build
before investigating. If it ever reproduces, that is new information worth
recording here.

### How it was broken, because it will recur

A fresh clone, or a branch switch after an install on another branch, reproduces
all of this. Both symptoms had the **same single cause** and the same two-command
fix.

`@testing-library/jest-dom` imports `@testing-library/dom`, which was present in
`package-lock.json` but **absent from `node_modules`**. Every suite died at
import time in `src/__tests__/setup.ts`:

```
Error: Cannot find package '@testing-library/dom'
```

That cascaded into typecheck, because `screen` and `fireEvent` are re-exported
from `@testing-library/dom` — so `@testing-library/react` appeared not to export
them, producing `TS2305` plus a run of `TS7006` implicit-`any` errors in
`CommandPalette.test.tsx`.

A second, independent typecheck failure came from a **stale `.next/`**:
`.next/types/validator.ts` referenced `src/app/admin/settings/page.js`, which
exists on branch `feature/release-awesome/0010` but not on `development` — left
behind by a build on that branch.

```bash
npm install     # restores @testing-library/dom
rm -rf .next    # drops the cross-branch validator reference
```

**It recurred immediately after the `0010` merge**, with a different missing
package: `0010` adds `casbin` to `package.json`, and typecheck failed with
`TS2307: Cannot find module 'casbin'` until `npm install` ran again. Treat
`npm install` as part of every branch operation, not an occasional repair.

`npm install` changed neither `package.json` nor `package-lock.json`, which
confirms it was purely a `node_modules` desync and **not** a defect in `src/`.

### Route inventory, from the verified build

The build output confirms the gaps catalogued below:

| Route | Rendering |
|-------|-----------|
| `/` | static, 1m revalidate — **the platform homepage** |
| `/register`, `/login` | static |
| `/about`, `/contact`, `/blog`, `/opengraph-image`, `/_not-found` | static — `/about`, `/contact`, `/blog` are the owner's, pending deletion by task 6.4 |
| `/[username]` | static |
| `/[username]/about`, `/[username]/blog`, `/[username]/blog/[slug]`, `/[username]/contact` | dynamic |
| `/admin`, `/admin/login`, `/admin/settings`, `/admin/testimonials`, `/admin/tools`, `/admin/tools/[id]`, `/admin/tools/new` | dynamic |
| `/blog/[slug]` | dynamic |
| `/api/contact`, `/api/register` | dynamic |
| Proxy (Middleware) | active |

Still no `/admin/projects` or `/admin/blog` — [G2](#g2--admin-navbar-links-to-pages-that-do-not-exist---mostly-fixed-2026-11-01)
is now two pages rather than three, since `0010` brought `/admin/settings`.
`/api/notify` is still absent, so [G1](#g1--apinotify-does-not-exist) stands —
`/api/contact` and `/api/register` are the only route handlers.

Worth a second look: `/[username]` is prerendered **static** while all four of
its child routes are dynamic. Nothing depends on that today, but an inconsistency
at the root of the tenant surface is the kind of thing that surprises someone
later.

### Lint warnings (8, all non-blocking)

- `react-hooks/set-state-in-effect` — `Navbar`, `ScrollSmooth`, and others call
  `setState` synchronously inside `useEffect`. Real smell, low severity.
- `@typescript-eslint/no-unused-vars` — `techMarquee` in `MarqueeTech`, `table`
  in `queries-configured.test.ts`.

---

## Branch history — `0010` is merged

**Merged 2026-11-01**, commit `2abae0c`. `development` now carries the
multi-tenant tenant surface. This section is kept as a record of what arrived,
because the gaps below refer to it.

```mermaid
gitGraph
  commit id: "efa8456"
  branch feature/release-awesome/0010
  commit id: "8d97778"
  checkout main
  commit id: "f5fcaa5" tag: "docs"
  commit id: "eadbdcb" tag: "G10 fix"
  commit id: "1075451" tag: "LandingPage"
  merge feature/release-awesome/0010 id: "2abae0c"
```

45 files, +5115 / −713, zero conflicts. What the merge brought in:

| Area | Files |
|------|-------|
| Per-tenant routes | `src/app/(portfolio)/[username]/{page,layout,about,contact,blog}` |
| Per-tenant data layer | `src/lib/queries-by-user.ts` |
| RBAC | `src/lib/casbin/enforcer.ts`, `src/lib/casbin/model.conf` — **slated for deletion**, [ADR-018](./decisions.md#adr-018--remove-casbin) |
| Schema | `supabase/migrations/0005_multi_tenant.sql` |
| Admin settings | `src/app/admin/settings/page.tsx`, `src/components/Layouts/AdminSettings/` |
| Profile context | `src/components/Elements/Providers/ProfileProvider/` |
| Domain types | `Profile`, `BlogPost` in `src/lib/types.ts` |
| Spec + steering | `.kiro/specs/multi-tenant-portfolio/`, rewritten `.kiro/steering/*` |

`AdminNavbar` now takes `visibleItems: NavItemKey[]` and `admin/layout.tsx`
computes it via `getVisibleNavItems(user.email)`. Both are undone by task 7 of
[`specs/platform-homepage-signup`](../specs/platform-homepage-signup/tasks.md).

### Work lost in an earlier branch switch

A `git checkout development` during an earlier session discarded uncommitted
changes:

- `src/app/page.tsx` had been rewritten to render `<LandingPage/>` — **reverted**.
- `package.json` had gained `@react-three/fiber`, `@react-three/drei`, and a
  `lucide-react@1.33` bump — **reverted**.

`src/components/Layouts/LandingPage/index.tsx` survived untracked and is now
committed (`1075451`). Reconstructing the integration is task 1 of
[`specs/landing-3d-experience`](../specs/landing-3d-experience/tasks.md).

### What the merge did not deliver

It delivered the tenant surface. The **platform** surface — homepage,
registration, approval, safe usernames — exists nowhere:

| Missing | Tracked as |
|---------|-----------|
| Platform homepage at `/` | [G12](#g1--apinotify-does-not-exist) |
| Self-service registration | [G13](#g1--apinotify-does-not-exist) |
| Username reservation and sanitisation | [G14](#g1--apinotify-does-not-exist) |
| Tenant-aware contact delivery | [G11](#g1--apinotify-does-not-exist) |

All four are specified in
[`specs/platform-homepage-signup`](../specs/platform-homepage-signup/requirements.md),
whose preconditions (tasks 0.1–0.2, 0.4) are now complete.

---

## Known gaps on `development`

Ordered by blast radius. Each is a candidate spec, not a bug to fix in passing.

### G1 — `/api/notify` does not exist

`src/lib/notify-client.ts` POSTs every page view and CV click to `/api/notify`.
The only route handler in the tree is `src/app/api/contact/route.ts`. **Every
analytics beacon 404s.** Two empty untracked directories, `src/lib/apis/contact/`
and `src/lib/apis/notify/`, hint at an abandoned refactor.

Either implement the route or delete the client. Silent 404s on every page load
are the worst of both.

### G2 — Admin navbar links to pages that do not exist — ✅ MOSTLY FIXED 2026-11-01

`src/components/Layouts/AdminNavbar/index.tsx` renders six links. Reality:

| Link | Page on `development` |
|------|----------------------|
| `/admin` | ✅ `src/app/admin/page.tsx` |
| `/admin/testimonials` | ✅ `src/app/admin/testimonials/page.tsx` |
| `/admin/tools` | ✅ `src/app/admin/tools/{page,new,[id]}` |
| `/admin/settings` | ✅ arrived with the `0010` merge |
| `/admin/projects` | ❌ no page — **link removed** |
| `/admin/blog` | ❌ no page — **link removed** |
| `/admin/about/section1`, `/section2` | ❌ no page — **links removed** |

**Updated 2026-11-01: it was four dead links across three sections, not two.**
Casbin had been hiding them by accident — an unmatched subject fell back to
`["dashboard"]`, which filtered out every entry whose page had never been
built. Removing Casbin would have exposed all four to every signed-in tenant,
so the navbar was pruned to the routes that exist: Dashboard, Tools,
Testimonials, Settings.

`src/components/Layouts/AdminNavbar/index.test.ts` now checks every href
against the filesystem, so this cannot come back silently.

**Projects and Blog were built and relinked on 2026-11-01** —
[`specs/admin-content-crud`](../specs/admin-content-crud/tasks.md) tasks 5.1–5.4.
Six admin routes now exist where there were three: `/admin/projects`,
`/admin/projects/new`, `/admin/projects/[id]`, `/admin/blog`,
`/admin/blog/new`, `/admin/blog/[id]`.

**Still unlinked, because still unbuilt:** `/admin/about/section1` and
`/admin/about/section2`. The test asserts their absence as well as the
others' presence, so neither half can drift.

Covered by [`specs/admin-content-crud`](../specs/admin-content-crud/requirements.md).

### G3 — Embedded tools cannot render

`src/lib/tools/registry.ts` declares 11 tool components and its header comment
points at `src/components/tools/ToolEmbed.tsx`. **`src/components/tools/` does
not exist.** A `Tool` row with `kind: "embedded"` has nothing to render.
Dependencies are already installed and shipping weight for nothing:
`tesseract.js`, `@imgly/background-removal`, `qrcode`, `browser-image-compression`,
`sql-formatter`, `diff`, `js-yaml`.

Covered by [`specs/embedded-tools-platform`](../specs/embedded-tools-platform/requirements.md).

### G4 — `public/models/barong.glb` is 78 MB — ⚠️ MITIGATED 2026-12-20 (0023)

Untracked, so not yet in git history. Committing it would permanently bloat the
repo and breach Vercel deployment size limits. Must be compressed
(Draco/meshopt, typically >90% reduction) and/or moved to Supabase Storage
before any commit. Covered by
[`specs/landing-3d-experience`](../specs/landing-3d-experience/requirements.md),
Requirement 2.

### G5 — `/blog` and `/blog/[slug]` are `notFound()` stubs — ✅ GONE (0023: the pages and `posts` code were deleted)

Both call `notFound()` with no other body. The `posts` table, the `Post` domain
type, `getPosts`/`getPostBySlug`, and `getListPosts`/`getPostById` all exist and
are unreachable from any route.

### G6 — Backup files are inside `tsconfig.json` include — ✅ FIXED 2026-12-20 (0023)

`tsconfig.json` explicitly lists
`src/components/Elements/ScrollSmooth/index.tsx.bak` and
`src/app/(portfolio)/[username]/page.tsx.bak` in `include`. The second does not
exist on `development`. Backup files should be deleted, not type-checked.

### G7 — README is the unmodified `create-next-app` template — ✅ FIXED 2026-12-20 (0023)

Zero project information, while the admin `SetupNotice`
(`src/app/admin/layout.tsx`) tells the operator to find the "full walkthrough in
README.md".

### G8 — `vitest.config.ts` coverage `exclude` list is very wide — ✅ FIXED 2026-12-20 (0023)

All of `src/components/Layouts/**`, `src/lib/admin/**`, `src/lib/supabase/**`,
every `page.tsx`, and ~20 individual components are excluded. Reported coverage
describes a small slice of the codebase. Several entries are duplicated
(`MaskReveal`, `HeroMobile`, `HeroOverlay` appear twice).

### G9 — Contact rate limiting is per-instance in-memory — ✅ FIXED IN CODE 2026-12-20 (0023, needs the env vars)

`src/app/api/contact/route.ts` keeps `hits` in a module-level `Map`. On Vercel
this resets per cold start and is not shared across instances. The code says so
in its own comment and leans on Turnstile as the real control. Acceptable as
designed — documented so nobody mistakes it for a guarantee.

### G10 — Admin testimonials list uses the *public* query — ✅ FIXED 2026-11-01

`src/app/admin/testimonials/page.tsx:1` imports `getTestimonials` from
`@/lib/queries` — the anon-client read that hard-filters `.eq("published", true)`.
The admin table therefore **cannot show unpublished testimonials**, which are
exactly the rows an editor needs to see in order to publish them.

`getListTestimonials()` in `src/lib/admin/queries.ts:62` is the correct function
— cookie-aware client, no `published` filter — and is currently **unreferenced
anywhere in `src/`**.

The page also omits `export const dynamic = "force-dynamic"`, unlike
`src/app/admin/page.tsx` and `src/app/admin/tools/[id]/page.tsx`, so it can be
served from cache after a mutation.

**Resolved.** `src/app/admin/testimonials/page.tsx` now reads through
`getListTestimonials()`, declares `dynamic = "force-dynamic"`, and reports the
draft count; `TestimonialRowWithActions` marks an unpublished row with an amber
border and a "Not published" chip, keyed off the *persisted* `item.published`
rather than the pending toggle, so a draft stays marked mid-edit. Covered by 11
tests across `src/lib/admin/queries.test.ts` and
`src/app/admin/testimonials/page.test.tsx`, verified to fail when the defect is
reintroduced. Task 1 of
[`specs/admin-content-crud`](../specs/admin-content-crud/tasks.md).

---

### G18 — The open-redirect guard accepted a backslash bypass — ✅ FIXED 2026-11-01

`src/app/admin/login/page.tsx` sanitised its `?redirect=` parameter with:

```ts
const redirect = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/admin";
```

That **accepts `/\evil.com`**. Browsers normalise a backslash to a forward
slash, so the value resolves protocol-relative to another origin — exactly what
the `//` check was there to stop. `/\\evil.com` behaves the same way.

**Fixed** in `src/lib/safe-redirect.ts`, which rejects a value that does not
start with `/`, starts with `//`, contains a backslash anywhere, or contains any
C0 control character — `\n`, `\r` and `\t` are stripped or normalised
inconsistently between parsers, which is enough on its own to smuggle a
different target.

19 tests, including a property asserting that whatever the guard returns is
always a same-site path across 1000 generated inputs. The guard is now shared
by `/login` and the `/admin/login` redirect stub rather than restated inline.

### G20 — Admin list reads leaked every other tenant's published rows — ✅ FIXED 2026-11-01

Found while re-baselining [`specs/admin-content-crud`](../specs/admin-content-crud/requirements.md).

`getListProjects`, `getListTestimonials`, `getListTools`, `getProjectById` and
`getToolById` queried with **no `user_id` filter at all**, relying entirely on
RLS. But the select policies read:

```sql
published = true OR user_id = (select id from public.profiles where id = auth.uid())
```

That `OR` is there so anonymous visitors can read published content. For an
*authenticated* admin query it means the caller got their own rows **plus every
approved tenant's published rows**. Tenant A's admin list showed tenant B's
published projects, and `getProjectById` would open one in the editor.

The update policies still blocked the write, so A could not change B's content —
which is exactly why this stayed quiet. A read leak that fails only at save
time looks like a bug in the form, not a boundary violation.

**Fixed** by filtering every admin read on `user_id` explicitly, via an
`ownerId()` helper, and returning `[]` / `null` with no session rather than
querying unscoped. `reorderEntities` is scoped the same way: RLS would have
refused a cross-tenant write anyway, but *per row inside a `Promise.all`*,
leaving some of the caller's own rows renumbered and the rest not. Covered by
8 tests in `src/lib/admin/queries.test.ts`.

> **`posts` cannot be scoped**: migration `0005` made `projects`,
> `testimonials`, `about_scenes`, `blogs` and `tools` per-tenant and left
> `posts` alone as single-owner legacy. `getListPosts` and `getPostById` are
> therefore still unscoped, and `reorderEntities` skips the filter for that
> kind. One more reason the blog admin belongs on `blogs` — see
> [G16](#g1--apinotify-does-not-exist).

### G21 — Admin settings read `profiles` and wrote `site_settings` — ✅ FIXED 2026-11-01

`getSettingsForAdmin()` read the signed-in tenant's row from `profiles`.
`updateSettings()` upserted **`site_settings` with a hardcoded `id: 1`**.

So `/admin/settings` appeared to save and then redisplayed the old values,
because the read never saw the write. On a multi-tenant platform it was worse:
every tenant's save collided into the same global row.

**Fixed.** `updateSettings` now updates `profiles` filtered on `user.id` —
`profiles.id` *equals* `auth.users.id`, so that is the row key. `update` rather
than `upsert`, because the row is created by `handle_new_user` and an upsert
keyed on id could silently insert a profile with no username. Revalidation
targets that tenant's own paths instead of the whole site.

**Four `SettingsInput` fields cannot persist** and are deliberately not written:
`url`, `homeShowTools`, `homeShowBlog` and `stat`. `profiles` has no such
columns, and `getSettingsForAdmin` already returns them hardcoded. The form must
stop offering fields that cannot be saved — part of the
[`specs/admin-content-crud`](../specs/admin-content-crud/requirements.md)
re-baseline.

**Consequence worth knowing:** the owner's legacy `/about` and `/contact` read
`getSettings()`, which still reads `site_settings`. They will no longer reflect
edits made in the admin panel. That is correct for a platform, and both pages
are deleted by task 6.4 of
[`specs/platform-homepage-signup`](../specs/platform-homepage-signup/tasks.md).

### G19 — A pending tenant cannot preview their own portfolio

Consequence of the approval gate, not a defect, but it is the first thing a
tenant will ask for.

`getProfileByUsername` uses the cookieless anon client — deliberately, because
that is what keeps tenant pages ISR-cacheable — so it has no `auth.uid()` to
compare against and the owner is gated along with everyone else. A tenant whose
status is `pending` can use the entire CMS but sees a 404 at their own
`/:username`.

Requirement 5.7 of
[`specs/platform-homepage-signup`](../specs/platform-homepage-signup/requirements.md)
only promises CMS access, so this is within spec. Closing it properly means a
preview path that reads as the authenticated user — a separate route, or a
signed preview token — and that trades away the cacheability the anon client
buys. Worth a spec of its own rather than a quiet exception.

## Multi-tenant product gaps

The gaps above are defects in what exists. These four are **missing
foundations** for the product described in [product.md](./product.md). None is
closed by merging `0010`.

### G11 — The contact form emails the platform owner for every tenant — ✅ FIXED 2026-11-01

`src/app/api/contact/route.ts` resolves its recipient from a single
`CONTACT_TO_EMAIL` environment variable. On branch `0010`,
`src/app/(portfolio)/[username]/contact/page.tsx` renders the **same**
`<ContactForm/>`, and `src/hooks/useContactForm.ts:139` posts to the **same**
`/api/contact`.

Consequence: a visitor filling in the contact form on *any* tenant's portfolio
sends the message to the platform owner's inbox. The tenant never learns anyone
tried to reach them, and the owner receives mail addressed to someone else.

This is a cross-tenant data-flow defect, not a missing feature. Severity: high.
It leaks correspondence between tenants and silently loses every tenant's leads.

Two traps in fixing it, both verified:

- **Do not deliver to `profiles.email`.** It is tenant-editable free text
  (`src/components/Layouts/AdminSettings/index.tsx:126`, column
  `text not null default ''`), `handle_new_user()` never populates it so it is
  `''` for every newly registered tenant, and a tenant could point it at a third
  party — making the platform deliver visitor-composed HTML to that victim from
  its own verified domain. Deliver to **`auth.users.email`**, which Supabase Auth
  confirms; keep `profiles.email` as the public display value.
- **A verified Resend domain is a prerequisite.** The handler's current fallback
  sender, `onboarding@resend.dev`, only delivers to the Resend account owner and
  returns 403 for any other recipient — so without a verified domain the fix
  fails for every tenant but one.

`auth.users` is not readable by the anon client, so this gives
`SUPABASE_SERVICE_ROLE_KEY` a new legitimate consumer and it must be retained
despite [ADR-018](./decisions.md#adr-018--remove-casbin) removing its previous
one.

**Resolved.** `POST /api/contact` now takes a `username`, resolves the profile
with the anon client — so `0006`'s narrowed policy excludes unapproved tenants
for free — and reads the recipient from `auth.users.email` with the service-role
client. An unresolvable username is a 404 and **never** falls back to
`CONTACT_TO_EMAIL`; that address now serves only the platform-level form at
`/contact`, which supplies no username. A second rate limiter caps 20 messages
per tenant per hour, because one shared verified sender domain means one
tenant's spam complaints cost everyone's deliverability. 25 tests, including a
property over 200 tenant pairs.

**Still required before this works in production:** a verified Resend domain.
`CONTACT_FROM_EMAIL` is no longer optional and the `onboarding@resend.dev`
fallback is gone — task 8.0.

### G12 — The root is still one person's portfolio — ⚠️ MOSTLY FIXED 2026-11-01

`/` renders `HeroSection` + `MarqueeTech` + `WritingSliderSection` +
`Testimonials` from `getSettings()` — the primary owner's content. In the target
product the root is the platform homepage: 3D hero, value proposition, and a CTA
to register or sign in.

Also still owner-shaped at the root, and slated for deletion per
[ADR-015](./decisions.md#adr-015--the-root-is-the-platform-not-a-portfolio):
`/about`, `/contact`, `/blog`, `/blog/[slug]`.

Three things in the root layout are wrong for a platform and easy to miss:

- the title template `"%s - Gregorius Dimas A Yudhana"`,
- the `Person` JSON-LD describing the owner,
- the `keywords` array, which is entirely that one person's SEO.

**Mostly resolved.** `/` is now `PlatformHome`: a value proposition, a
three-step explanation, Create portfolio / Sign in, and a live showcase of
approved tenants. The root layout no longer claims to be about a person — the
`Person` JSON-LD and the fourteen owner-specific keywords are gone, and the
title template, description, OpenGraph and Twitter fields come from a
`PLATFORM` constant.

**Two things remain:**

1. `/about`, `/contact` and `/blog` still serve the owner. They are no longer
   linked from the root navbar, but they exist — task 6.4, which is blocked on
   task 0.3 because deleting them before `/dimasyudhana/*` works would simply
   lose the content.
2. `PLATFORM.name` is the placeholder `"Portfolio Platform"`. **The product has
   no name**, and choosing one is a product decision. Every string in that
   constant is meant to be replaced.

The 3D hero for this page is still
[`specs/landing-3d-experience`](../specs/landing-3d-experience/requirements.md).

### G13 — There is no registration anywhere — ✅ FIXED IN CODE 2026-11-01

Verified by grep across the tree: the only auth call in `src/` is
`supabase.auth.signInWithPassword` in `src/app/admin/login/page.tsx`. There is
no `signUp`, no `/register` route, and no approval flow.

`handle_new_user()` creates a `profiles` row on insert into
`auth.users`, so the database side of signup is ready — but nothing can trigger
it except creating a user by hand in the Supabase dashboard. The product
premise, "anyone can register", is entirely unimplemented.

There is still no `profiles.status` column, so the waitlist model in
[product.md](./product.md#registration-and-approval) has nowhere to store state.

**Resolved in code.** `/register` with a `RegisterForm`, `POST /api/register`
layering honeypot → per-IP rate limit → validation → Turnstile → username
availability → `signUp`, `/login` relocated from `/admin/login`, and
`profiles.status` with a `PendingNotice` in the admin shell.

**Unverified against a database.** Nothing here has run against a real Supabase
project, because the migrations have never been applied —
[G17](#g1--apinotify-does-not-exist).
Registration will fail until `0005` and `0006` are applied, and task 9.2 is what
proves it works.

### G14 — `handle_new_user` can mint unreachable usernames — ✅ FIXED IN MIGRATION 2026-11-01

Three defects in the same function in
`supabase/migrations/0005_multi_tenant.sql`:

1. **No reserved-word check.** `/:username` is a top-level dynamic segment and
   Next.js resolves static routes first. A user whose username derives to
   `admin`, `api`, `login`, `register`, `about`, `contact`, `blog`, or `tools`
   registers successfully and their portfolio is **permanently unreachable**,
   with no error surfaced anywhere.
2. **No slug sanitisation.** `split_part(new.email, '@', 1)` passes through
   dots, plus signs, and underscores — `john.doe+test@x.com` yields
   `/john.doe+test`.
3. **No case normalisation**, while `profiles_username_idx` is a plain unique
   index. `John@x.com` and `john@x.com` become two distinct tenants whose URLs
   differ only by case.

The existing collision loop only compares against rows already in `profiles`,
so none of the three is caught.

**Resolved in `supabase/migrations/0006_platform_signup.sql`**, which replaces
the function:

- a `reserved_usernames` table — read by the trigger *and* by the application,
  so the two cannot disagree — seeded with every root static segment plus the
  words a platform is likely to claim;
- sanitisation to `[a-z0-9-]`, hyphen-run collapsing, and a stem capped at 32 so
  a collision suffix cannot breach the 40-character ceiling;
- a unique index on `lower(username)`, replacing the case-sensitive one.

A username the user **typed** is rejected with a parseable
`USERNAME_INVALID` / `_RESERVED` / `_TAKEN` prefix; one **derived** from their
email is silently replaced with a safe alternative. Renaming something somebody
chose is worse than an error; silently allocating one they never saw is fine.

`src/lib/routes.test.ts` asserts every root static segment is present in that
reserved list, so adding a route without reserving the name fails CI.

**Unverified against a database** — the migration has never been applied. Task
9.2 registers `admin@`, `api@` and `John.Doe+test@` and records what each
actually produces.

### G15 — Casbin RBAC is modelled for staff, not tenants — ✅ FIXED 2026-11-01

`casbin_rule` is seeded with `p` rows for roles `admin` and `editor`,
and `g` rows assigning two specific usernames to them. `getVisibleNavItems()`
falls back to `["dashboard"]` when no policy matches.

In a platform where anyone registers, a newly created tenant has no `g` row, so
`getVisibleNavItems()` returns `["dashboard"]` and **the new tenant cannot reach
any page that edits their own portfolio.** The fallback is correct as
least-privilege; the model is simply the wrong shape for open multi-tenancy.

Since all users are equal tenants
([ADR-017](./decisions.md#adr-017--all-users-are-equal-tenants-no-platform-admin-role)),
per-user nav policy buys nothing: every tenant should see every item, scoped by
RLS to their own rows.

**Resolved.** `src/lib/casbin/`, the `casbin_rule` table, its seed in `0005`,
and the `casbin` dependency are all gone per
[ADR-018](./decisions.md#adr-018--remove-casbin). `AdminNavbar` takes no props
and renders a fixed list, so there is no mechanism left by which a newly
registered tenant could see less. `src/proxy.ts` remains the route-level guard
and `requireAdmin()` the mutation-level one — neither was weakened.

Removing it also removed an accident worth knowing about: see
[G2](#g2--admin-navbar-links-to-pages-that-do-not-exist---mostly-fixed-2026-11-01).

### G16 — Single-owner tables have no owner — ✅ FIXED IN CODE (0023; the tables drop with migration 0011)

`posts` and `site_settings` have no `user_id`. In a many-user product their
contents belong to nobody in particular:

- `site_settings` is superseded by `profiles`; stop reading it once `0010` lands.
- `posts` is superseded by `blogs`. Decide: migrate rows with a `user_id`, or drop.
- `tools` — **resolved.** On branch `0010` it already has `user_id`, a
  `tools_user_published_idx` index, and the same four per-tenant RLS policies as
  `projects` and `blogs` (`0005_multi_tenant.sql`, lines 345–403). It is a
  per-tenant table, so tools belong at `/:username/tools`, and
  `getToolsByUsername()` already exists in `queries-by-user.ts`.
  [`specs/embedded-tools-platform`](../specs/embedded-tools-platform/requirements.md)
  is re-baselined accordingly and no longer blocked.

Only `posts` and `site_settings` remain open, and both are superseded rather
than contested.

### G17 — Migration 0005 had a syntax error, so the multi-tenant schema has never been applied

Found 2026-11-01 while writing `0006`. In `0005_multi_tenant.sql`, the
`casbin_rule` seed read:

```sql
  ('p', 'admin', 'testimonials', 'read')   -- no comma
  ('p', 'editor', 'dashboard', 'read'),
```

`insert ... values (...) (...)` does not parse. Postgres aborts the file at that
point, so **`0005` could never be applied to any database** — not the first
time, not partially, not at all.

**Fixed**: the `casbin_rule` section is removed entirely (it was going away per
[ADR-018](./decisions.md#adr-018--remove-casbin) regardless), which takes the
syntax error with it. Section headers were renumbered, and a note at the top of
the file explains the gap in the sequence.

**The operational consequence is the part that matters.** If `0005` never ran,
then the live Supabase project still has the **single-tenant** schema: no
`profiles`, no `user_id` on content tables, no `blogs`. Yet the merge has
already shipped code that depends on all three. Expect, until the migrations are
applied:

| Surface | Behaviour against the un-migrated database |
|---------|--------------------------------------------|
| `/:username/*` | `getProfileByUsername` returns `null` → `notFound()` for every username |
| `/admin/settings` | reads `profiles`; fails or renders empty |
| `/`, `/about`, `/contact` | unaffected — still on `site_settings` |
| `/admin/testimonials`, `/admin/tools` | unaffected |

So the public site does not break, but **the entire tenant surface is dark**.
Verify this against the real project before concluding anything from a 404 at
`/dimasyudhana`: the cause is most likely a missing schema, not a missing
profile.

This is what task 0.3 of
[`specs/platform-homepage-signup`](../specs/platform-homepage-signup/tasks.md)
exists to establish, and it now has a second job: apply `0005` and `0006`, in
that order, and confirm both succeed.

Also worth recording, since an earlier reading of this file got it wrong: the
two `tools` blocks in `0005` are **not** duplicates. The first creates the table
on a fresh install; the second upgrades an existing single-owner `tools` table
by adding `user_id`, backfilling it, and swapping the global unique constraint
on `slug` for a composite one on `(user_id, slug)`. Both paths are needed, and
each is a no-op in the situation the other handles.
