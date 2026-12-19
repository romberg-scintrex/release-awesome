# Current State

Baseline: branch **`development`**, HEAD `2abae0c` — **`0010` is merged**, so
the multi-tenant tenant surface is now live on this branch. Verified 2026-11-01
by reading the tree and running the full gate.

> Re-verify before trusting this file. `git log --oneline -1` should print
> `2abae0c`. If it does not, the gaps below may already be closed.

---

## Direction change — 2026-12-19: self-service, instant, per-username

The target is now stated as three testable properties. Everything below is
measured against them, not against the older waitlist model.

1. **Instant onboarding.** A visitor registers at the root and, in the same
   flow, lands in *their own* admin panel with a live portfolio. No review —
   [ADR-020](./decisions.md#adr-020--open-registration-instant-publication-no-review).
2. **Per-username admin, hard isolation.** The panel is at `/:username/admin`, and
   no signed-in user can open, read, or write another's —
   [ADR-021](./decisions.md#adr-021--the-admin-panel-lives-under-the-tenants-own-path).
3. **The portfolio is 100% the tenant's data.** Header, footer, hero, and body
   all come from what that tenant entered in their admin panel. Nothing — not a
   name, an email, a photo, a marquee line, a blog slide — comes from the
   platform owner.

Specified in [`specs/instant-tenant-portfolio`](../specs/instant-tenant-portfolio/requirements.md).
The gaps it closes, found by tracing each property through the code, are G24–G37 and G56 here, and G38–G46 [below](#consent-privacy-and-deletion--2026-12-20).
**Severity is relative to the three properties**, not to the old model.

### Property 3 is currently false — G24 and G25 are the headline

| # | Gap | Evidence | Severity |
|---|-----|----------|----------|
| **G24** | **Every tenant's footer, command palette and hero fall back to the owner's identity.** `SiteFrame` is mounted in the **root** layout, but `ProfileProvider` is mounted in `[username]/layout.tsx` — *below* it. `useProfile()` inside `SiteFrame` therefore always returns `undefined` on a tenant page, and `Footer` evaluates `profile?.name ?? settings.name` against `getSettings()`, i.e. the owner's `site_settings` row: **name, email, four social links, description**. `CommandPalette`, `MaskReveal`, `HeroMobile` and `HeroOverlay` read `useSettings()` the same way. | `app/layout.tsx:88`, `SiteFrame/index.tsx:35`, `Footer/index.tsx:15-24`, `MaskReveal/index.tsx:25-29` | 🔴 high — directly violates property 3, and a visitor to a brand-new tenant sees *someone else's* contact details |
| **G25** | **Hard-coded owner strings in the hero.** `TEXT_LINE1` (`"GREGORIUS DIMAS A YUDHANA"`), `TEXT_LINE2` (the owner's skill list) and `ROLES` (`Software Engineer / Golang Developer / Next JS Developer`) are module constants rendered on every tenant's hero. `profile.heroBackURL ?? "/images/p3.webp"` and `…heroFrontURL ?? "/images/p2.avif"` fall back to **the owner's portrait files**. | `lib/utils.ts:29-35`, `MaskReveal`, `HeroOverlay`, `HeroMobile`, `[username]/page.tsx:62-77` | 🔴 high |
| **G26** | **The "Writing" section of every tenant home page is the owner's seed slides.** `[username]/page.tsx` passes `defaultSlides` from `lib/default.ts`. It should render that tenant's published `blogs`. | `[username]/page.tsx:8,97` | 🔴 high |
| **G27** | **Tenant OG/metadata fall back to the owner.** `siteName: SITE.name`, `SITE.description`, and the `/opengraph-image` fallback are the owner's. A tenant with no description shares a link that says it belongs to someone else. | `[username]/layout.tsx:24-51`, `app/opengraph-image.tsx` | 🟠 medium |
| **G28** | **A new tenant starts as a blank page.** `handle_new_user` inserts only `id, username, name, email`; `role`, `description`, `location`, socials, hero images are empty strings/null. Combined with G24/G25 the empty fields are *filled with the owner's data* rather than shown as empty. Needs an explicit empty-state design plus a first-run checklist in the admin. | `0006…sql:197` | 🟠 medium |
| **G29** | **Some content cannot be edited at all.** `about_scenes` has no admin page (`/admin/about/*` is still "unbuilt and deliberately unlinked"), so `/:username/about` is un-authorable. `SettingsInput.stat`, `homeShowTools`, `homeShowBlog` and `url` cannot persist (G21). The portfolio cannot be "per the admin input" where there is no input. | G2, G21 | 🟠 medium |

### Property 2 — isolation by path does not exist yet

| # | Gap | Evidence | Severity |
|---|-----|----------|----------|
| **G30** | **The admin panel is at `/admin`, not `/:username/admin`, and nothing compares a path to a session.** Isolation today is a *property of the data layer* (every read filters `user_id = auth.uid()`; RLS agrees). That is sound — and it is the layer ADR-021 keeps as the real boundary — but there is no route-level guard, no tenant-named URL, and no test that user A requesting user B's admin path is turned away. | `src/app/admin/**`, `lib/supabase/middleware.ts` | 🔴 high — the stated requirement |
| **G31** | **24 files hard-code `"/admin…"`** — the navbar, every form's redirect/revalidate, `safe-redirect.ts`'s default, `RegisterForm`'s post-signup `router.push("/admin")`, `PendingNotice`. All must become username-aware, and `AdminNavbar/index.test.ts`, which checks hrefs against the filesystem, must follow. | `grep '"/admin' src` | 🟠 medium (mechanical, large) |
| **G32** | **Admin dashboard counts are literals.** `admin/page.tsx` renders `10 / 6 / 4 / 3` for projects, posts, tools and testimonials for *every* tenant. **"View site" links to `/`**, not the tenant's portfolio. | `admin/page.tsx:15-50`, `admin/layout.tsx` | 🟠 medium — looks like cross-tenant leakage even though it is not |
| **G33** | **`posts` and `site_settings` remain unscoped** (G16/G20). `getListPosts`, `getPostById` and `reorderEntities("posts")` have no ownership filter. Reachable only through legacy paths now, but a tenant-isolation claim with a known unscoped table in the write path is not a claim worth making. Delete the legacy path — G23. | `lib/admin/queries.ts:236-253`, `admin/action.ts:50-96` | 🟠 medium |
| **G37** | **A tenant can rewrite their own `status` and `username` directly.** `profiles_auth_update` is `using (auth.uid() = id) with check (auth.uid() = id)` with **no column restriction**, and every signed-in browser holds the anon key plus their JWT. A `PATCH /rest/v1/profiles?id=eq.<me>` with `{"status":"approved"}` self-approves under today's model, and under the new one lets a *suspended* tenant undo their own takedown. `{"username":"admin"}` renames to a reserved word — `handle_new_user` only runs on **insert**, so the reserved list is not consulted — silently shadowing a route, and breaks invariant 24 and every bookmark. The admin form not offering these fields is not a control. | `0005…sql:72-74`, no column grants in `0006` | 🔴 high — exists **today**, in production, independent of this change |
| **G56** | **Any registered user can overwrite the owner's `site_settings` and rewrite or delete every `posts` row.** `0001`/`0002` created write policies `for insert/update to authenticated with check (true)` on both tables (`posts` also `for delete … using (true)`) — written when "authenticated" meant one admin. `0005` re-did the policies for `projects`, `testimonials`, `about_scenes`, `blogs`, `tools` and `storage.objects`, and **never touched these two** (grep of `0005`/`0006` for either table's policies is empty). Registration is open, so *authenticated* now means *anyone who signs up*. A single PostgREST `PATCH /rest/v1/site_settings` with their own JWT rewrites the name, email, socials and hero images that the root layout feeds into **every tenant's footer, palette and hero** (G24) — site-wide defacement and a phishing channel from one account. *Read from the migration files; confirm against the live project with `select * from pg_policies where tablename in ('site_settings','posts')` — dashboard edits would not show in the repo.* | `0001-init.sql:140-145`, `0002_blog_tools_about.sql:87-93`, nothing in `0005`/`0006` | 🔴 **critical** — live, one request, no skill needed |

### Property 1 — the approval model is still wired in end to end

| # | Gap | Evidence | Severity |
|---|-----|----------|----------|
| **G34** | **Approval is built, applied to the live database, and contradicts the goal.** `0006` set `profiles.status` default `'pending'` and narrowed anonymous RLS to `status = 'approved'` — **in production**. A user who registers today gets a 404 at their own `/:username`, a `PendingNotice` in the admin, and sign-up copy saying a person reviews them. Sites of the lie: `register/page.tsx:22`, `PlatformHome/index.tsx:75-76` ("Go live once reviewed — Every new portfolio is checked by a person before it is public."), `PendingNotice`, `getProfileByUsername`'s status gate, `toProfileStatus` defaulting to `"pending"`, `ProfileStatus` type. A forward migration `0007` is required — `0006` cannot be edited. | see ADR-020 | 🔴 high |
| **G35** | **"Immediate access" depends on an operator setting.** If Supabase Auth has *Confirm email* enabled, `signUp` returns no session and `POST /api/register` replies `confirmEmail: true` — the user is **not** signed in and reaches no admin. This cannot be fixed in code, and nothing in the repo records what the live project's setting is. **Verify it before anything else in this section.** | `api/register/route.ts:136-139` | 🔴 high — blocks property 1 outright |
| **G36** | **No abuse story survives removing review.** Without a human gate, spam and squatting rely on Turnstile and a per-instance in-memory rate limit (G9). There is no `noindex` for empty portfolios, no sitemap/robots, and the takedown switch is undocumented. See ADR-020 *Consequences*. | `api/register/route.ts`, no `robots.ts` | 🟡 accepted risk, mitigations in spec |

### Gaps in the documentation itself

These are errors in this `.claude/` tree, found while tracing the above. Several
were fixed in this change; the rest are called out so they are not trusted.

- `product.md` and `architecture.md` described `/:username` as gated by
  approval throughout (invariant 18, the state diagram, the routing diagram, the
  registration sequence). Rewritten.
- `current-state.md` (below) still says task 6.4 is "blocked on 0.3" and lists
  `/about`, `/contact`, `/blog` as live root routes; both were completed in
  commit `956834b`. The route inventory is from 2026-11-01 and predates it.
- `structure.md`'s tree predates the whole multi-tenant move: it shows
  `src/app/about/`, `contact/`, `blog/` at the root and no `(portfolio)` group, no
  `register`, `login`, `api/register`, `queries-by-user.ts`, `username.ts`,
  `rate-limit.ts`, `turnstile.ts`, `safe-redirect.ts`, `routes.ts`.
- `product.md` claimed migrations were unapplied. They were applied and verified
  (`fbd1604`); G17's consequences table is historical.
- `platform-homepage-signup` tasks 5.x, 9.4 and Requirement 5 specify the
  approval model and are now **superseded**, not merely old — see that spec's
  banner.
- `specs/README.md` listed `landing-3d-experience` as depending on task 6 and
  `admin-content-crud` as having "tasks 2+ need re-baseline"; the latter is 32 of
  36 done.

### Order of work

G37 and G35 first — G37 because it is a live privilege-escalation hole and a one-trigger fix, G35 because it is a dashboard toggle that gates everything — then G34 (the
migration and removal of the gate — until it lands, nobody can see their own
portfolio), then G24–G26 (the owner-identity leaks, which are visible to every
visitor the moment tenants can be seen), then G30–G32 (the path move), then the
rest. The tasks are in
[`specs/instant-tenant-portfolio/tasks.md`](../specs/instant-tenant-portfolio/tasks.md).

## Consent, privacy and deletion — 2026-12-20

Two requirements added to the direction above: **consent at registration**
([ADR-022](./decisions.md#adr-022--explicit-consent-at-registration-and-a-privacy-contact))
and **permanent self-service account deletion**
([ADR-023](./decisions.md#adr-023--self-service-permanent-account-deletion)).
Nothing for either exists in the code. Verified by grep: no `terms`/`privacy`
route, no consent field, no `deleteUser`, no `resetPasswordForEmail`, no
`updateUser`.

| # | Gap | Evidence | Severity |
|---|-----|----------|----------|
| **G38** | **Every registration control can be bypassed by calling Supabase directly.** The anon key is public, so any client can call `auth.signUp` with arbitrary metadata, skipping the honeypot, per-IP limit, Turnstile and **any consent checkbox** added to the form. Only `handle_new_user()` runs regardless — which is why ADR-022 puts consent enforcement there, and why Supabase's own CAPTCHA protection should be enabled. *Reasoned from the architecture; not exercised against the project.* | `api/register/route.ts`, `0006…sql §5` | 🔴 high — makes the consent requirement unenforceable if done in the form |
| **G39** | **No consent is captured, and there are no terms.** `/terms` and `/privacy` do not exist as routes (both are already reserved usernames), the register form has no checkbox, and `profiles` has no `consented_at` / `consent_version`. | `RegisterForm`, `app/` | 🔴 high — the requirement |
| **G40** | **There is no way to contact the system administrator.** Commit `956834b` deleted the root `/contact` and `PendingNotice` dropped its contact link, on the reasoning (ADR-015) that the platform needs no contact route. `POST /api/contact` still handles the platform-level form via `CONTACT_TO_EMAIL`, but no page posts to it. A user with inaccurate data has nowhere to go. | `956834b`, `api/contact/route.ts:60-66` | 🔴 high — the requirement |
| **G41** | **Existing accounts have never consented.** Every profile created before this change — including live tenants — has no record. They need a re-consent prompt, and "consent" must not be silently backfilled as given. | `profiles` | 🟠 medium |
| **G42** | **No way to delete an account, and the obvious implementation would leak files.** FKs cascade correctly (`auth.users → profiles → projects/testimonials/about_scenes/blogs/tools`, all `on delete cascade`), but **`storage.objects` is not part of that chain**: a deleted tenant's uploads under `media/{uid}/` would remain, public, with no owner. | `0005_multi_tenant.sql:26,110-112,199,325,384` | 🔴 high — the requirement |
| **G43** | **The first deletion code in a repo that forbids deleting on production.** AGENTS.md: *do not delete anything* on the live project. This feature must be built and tested on a Supabase branch; production is exercised once, by the operator, with a throwaway account. | AGENTS.md | process |
| **G44** | **No password reset and no email/password change.** Nothing calls `resetPasswordForEmail` or `updateUser`. A user who forgets their password is locked out for good — and cannot re-authenticate to delete their account. The login-email is also the contact-delivery address (`auth.users.email`), so a wrong or abandoned address silently loses every message. "Correct my data" for these two fields can only go through the contact channel. | `login/page.tsx`, grep | 🟠 medium |
| **G45** | **A deleted username is immediately claimable.** A stranger can take `/alice` and inherit its inbound links. Accepted in ADR-023 and disclosed in the dialog; a hold period would need a tombstone table. | — | 🟡 accepted |
| **G46** | **"Permanent" is not quite.** Provider backups/PITR retain data; sent contact emails cannot be recalled; the consent record is deleted with the profile. The privacy text must say so. | ADR-023 | 🟡 disclosure |

### Order of work, revised

G37, G35 → **G38/G39 (the trigger enforces consent at the same time `0007` is
written, so they ship in one migration)** → G34 → G40 (restore `/contact`, a small
page; do it with G39 so the consent text has somewhere to link) → G24–G26 →
G30–G32 → **G42 (deletion, on a branch)** → G41 → the rest. G44 is not in scope
here but should be scheduled: deletion's password check and the privacy contact
both lean on its absence.

## Job recommendations — 2026-12-20

New feature, specified in [`specs/job-recommendations`](../specs/job-recommendations/requirements.md)
under [ADR-024](./decisions.md#adr-024--job-recommendations-crawl-once-match-per-tenant-opt-in)
and [ADR-025](./decisions.md#adr-025--the-crawler-fetches-only-what-a-guard-allows-and-treats-pages-as-hostile).
**None of it exists.** The gaps below are what the feature stands on; each was
checked in the tree, not assumed.

| # | Gap | Evidence | Severity |
|---|-----|----------|----------|
| **G47** | **There is no skills model.** `profiles` has no skills column; the only signal is `projects.technologies` (per project) and the `tools` rows — and `tools` currently holds the owner-style tech stack with the two-meanings problem of [G22](#g22--the-tools-table-means-two-different-things). Matching on inferred skills would silently change what a model sees. A tenant-owned, editable list is required. | `lib/types.ts:35`, G22 | 🟠 prerequisite |
| **G48** | **No scheduler, no queue, no `vercel.json`.** A crawl cannot run inside a request. Nothing in the repo can run work on a timer or retry a failed batch. | `architecture.md` "no queue"; no cron config | 🔴 prerequisite |
| **G49** | **No AI integration.** No SDK, no key, no budget, no prompt-injection handling anywhere in the tree. The model sees untrusted web text; that has to be designed, not bolted on (ADR-025). | grep: no `anthropic` | 🔴 prerequisite |
| **G50** | **Outbound email to tenants is not production-ready.** A recurring digest needs a verified Resend domain — [task 8.0 of `platform-homepage-signup`](../specs/platform-homepage-signup/tasks.md), still open, and `onboarding@resend.dev` only delivers to the account owner. It also needs a one-click unsubscribe, which does not exist. | `api/contact/route.ts`, task 8.0 | 🔴 prerequisite |
| **G51** | **The service-role key gains a fourth consumer** (cron routes), and a *background* one: it runs with no user session. Every query in the matcher must be scoped by `user_id` explicitly because RLS does not apply to it — the same trap G20 documented. | G20 | 🟠 medium |
| **G52** | **SSRF and prompt injection are new attack surfaces.** The platform has never fetched a URL it did not hard-code. | ADR-025 | 🔴 high if built naively |
| **G53** | **Third-party terms.** Many job boards forbid automated access. "Any website" cannot mean "regardless of its terms". The operator owns which sources are enabled and must read their terms; this repo only enforces `robots.txt`. | ADR-024 | 🟠 process |
| **G54** | **New processor, new disclosure.** Skills and locations go to an AI provider. Privacy text, a feature-specific opt-in, and a withdrawal path (turn off ⇒ stop processing and drop matches) are required; ADR-022's consent does not cover it. | ADR-022 | 🟠 process |
| **G55** | **The admin navbar has no notification affordance.** No badge, no inbox, no unread state anywhere in the admin. | `AdminNavbar` | 🟡 small |

**Dependencies on other specs.** The admin page lives at `/:username/admin/jobs`,
so it needs [`instant-tenant-portfolio`](../specs/instant-tenant-portfolio/tasks.md)
groups 5 (admin path) and 10 (so deletion provably reaches these tables). It does
**not** need groups 4 or 6. If the path move slips, build against `/admin/jobs` and
let task 5.3 of that spec carry it over.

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
| `/opengraph-image`, `/_not-found` | static — `/about`, `/contact`, `/blog` were deleted by task 6.4 (`956834b`); this inventory otherwise dates from 2026-11-01 |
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

### G4 — `public/models/barong.glb` is 78 MB

Untracked, so not yet in git history. Committing it would permanently bloat the
repo and breach Vercel deployment size limits. Must be compressed
(Draco/meshopt, typically >90% reduction) and/or moved to Supabase Storage
before any commit. Covered by
[`specs/landing-3d-experience`](../specs/landing-3d-experience/requirements.md),
Requirement 2.

### G5 — `/blog` and `/blog/[slug]` are `notFound()` stubs

Both call `notFound()` with no other body. The `posts` table, the `Post` domain
type, `getPosts`/`getPostBySlug`, and `getListPosts`/`getPostById` all exist and
are unreachable from any route.

### G6 — Backup files are inside `tsconfig.json` include

`tsconfig.json` explicitly lists
`src/components/Elements/ScrollSmooth/index.tsx.bak` and
`src/app/(portfolio)/[username]/page.tsx.bak` in `include`. The second does not
exist on `development`. Backup files should be deleted, not type-checked.

### G7 — README is the unmodified `create-next-app` template

Zero project information, while the admin `SetupNotice`
(`src/app/admin/layout.tsx`) tells the operator to find the "full walkthrough in
README.md".

### G8 — `vitest.config.ts` coverage `exclude` list is very wide

All of `src/components/Layouts/**`, `src/lib/admin/**`, `src/lib/supabase/**`,
every `page.tsx`, and ~20 individual components are excluded. Reported coverage
describes a small slice of the codebase. Several entries are duplicated
(`MaskReveal`, `HeroMobile`, `HeroOverlay` appear twice).

### G9 — Contact rate limiting is per-instance in-memory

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

### G19 — A pending tenant cannot preview their own portfolio — ⛔ OBSOLETE 2026-12-19

> **No longer applies.** [ADR-020](./decisions.md#adr-020--open-registration-instant-publication-no-review)
> removes the `pending` state, so a new tenant's portfolio is live immediately and
> there is nothing to preview. Retained because the anon-client/ISR trade-off it
> describes is still why `getProfileByUsername` cannot see `auth.uid()`.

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

1. ~~`/about`, `/contact` and `/blog` still serve the owner.~~ Deleted in
   `956834b` (task 6.4).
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

### G16 — Single-owner tables have no owner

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

---

## G22 — The `tools` table means two different things

Found 2026-11-01, immediately after the migrations were applied to the live
project and `/:username/tools` went up.

All **15 rows** in `tools` are tech-stack entries — `gcp`, `golang`,
`typescript`, `docker`, `kubernetes`, `react` and so on. Every one is
`kind: "external"`. **There are zero `embedded` rows.**

So the same fifteen rows are now rendered twice, with two different meanings:

| Surface | What it shows them as |
|---------|-----------------------|
| `/:username` | a tech-stack **marquee**, via `getToolsByUsername()` |
| `/:username/tools` | a **tools catalogue**, under a heading promising browser tools |

Two consequences:

1. **`/:username/tools` is currently misleading.** It offers "Google Cloud
   Platform" as though it were something you could use, and every card says
   "Opens elsewhere".
2. **The nine embedded tool components are unreachable.** They are built,
   tested and code-split, but no row's `component_key` points at any of them —
   so [`specs/embedded-tools-platform`](../specs/embedded-tools-platform/tasks.md)
   task 7.2, the production-build CSP verification, has nothing to open.

**No column separates the two uses.** `kind` does not: the tech stack is
`external`, and a legitimate link-out tool would be too. `category` is loose —
the existing values are `Image`, `Developer` and `Utility`, applied to
programming languages.

This is [G16](#g16--single-owner-tables-have-no-owner)'s relative: one table
carrying two concepts. It needs a product decision, not a patch:

- **Separate the data** — a `tech_stack` table, or a column on `tools` that
  says which it is. Costs a migration; makes both surfaces mean what they say.
- **Filter the index** to rows with a `component_key`. One line, and honest —
  the page would read "No tools published yet", which is true. But it hides
  future genuine external tools.
- **Drop `/:username/tools`** until there is tool content to put on it.

Also noted while verifying: `MarqueeTech` and `getTools()` now have **no
consumers at all**. The root `/` dropped the marquee when it became the
platform homepage, and the tenant page renders its own. Both are dead code
pending the decision above.

### G23 — The single-owner read layer is now dead code — 📋 OPEN 2026-11-01

Task 6.4 deleted the root `/about`, `/contact` and `/blog` routes (ADR-015).
Those were the last callers of the pre-multi-tenant read layer, so the
following are now referenced by **nothing**:

| Symbol | File |
|--------|------|
| `getAboutScenes` | `src/lib/queries.ts` |
| `getPosts`, `getPostBySlug`, `getFeaturedPosts` | `src/lib/queries.ts` |
| `getTools`, `getFeaturedTools` | `src/lib/queries.ts` |
| `seedAboutScenes` | `src/lib/queries.ts` |
| `techMarquee` / `MarqueeTech` | `src/components/Layouts/MarqueeTech/` |

Still live, do **not** remove: `getSettings` (4 consumers, incl. the root
layout), `defaultSlides` (2, the tenant home page), and `getToolBySlug`
(referenced from a comment in `queries-by-user.ts`).

These are unreferenced, not wrong — every one of them queries without a
`user_id` filter, which is exactly why the tenant pages use
`queries-by-user.ts` instead. Deleting them is safe but is a separate change
from 6.4, and it interacts with the G22 decision and with ADR-002's seed-data
review. Left in place deliberately; `techMarquee` is one of the 9 baseline
lint warnings.

What task 6.4 *did* have to fix, because these would have shipped as 404s:

- `CommandPalette` offered **About** and **Contact** entries. Removed — the
  palette has no username, so it cannot build the tenant equivalents
  (Requirement 3.13, still open).
- `PendingNotice` linked to `/contact`. Removed; the platform has no contact
  route of its own.
- `revalidatePosts()` busted `/blog` and `/blog/[slug]`. Now only
  `/admin/blog`.
- `default.ts`'s about-scene seed had `button_url: "/contact"`. Now `""`.
- `middleware.test.ts` used `/about` as its public-route example. Now the
  tenant tree.
