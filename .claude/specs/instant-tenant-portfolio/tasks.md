# Tasks — Instant Tenant Portfolio

Order is strict: operator setting → database → data layer → server → UI → tests.
`[ ]*` is optional. **Run the gate before and after every task.** Supabase is the
production project: tasks marked 🔒 run on a **branch/throwaway project** first.

- [ ] 0. Preconditions
  - [ ] 0.1 **Operator:** record the live project's *Authentication → Email → Confirm email* setting and turn it **off** — _Requirements: 1.1, 7.3_
  - [ ] 0.2 Create a Supabase branch for 🔒 tasks; confirm `0005`+`0006` apply cleanly to it
  - [ ] 0.2a **Operator:** enable Supabase Auth CAPTCHA protection (Turnstile) — closes the direct-`signUp` door for rate/bot abuse (G38)
  - [ ] 0.2b **Operator:** supply the Terms and Privacy text and choose `CONSENT_VERSION`; confirm which regulation(s) apply with counsel
  - [ ] 0.3 Green gate on `0011` (`npm install`, `rm -rf .next`) so regressions are yours to tell

- [ ] 1. Migration `0007_instant_access.sql` 🔒 — _Requirements: 2.1, 2.3, 6.2_
  - [ ] 1.1 `status` default `approved`; backfill `pending`→`approved`, `rejected`→`suspended`; narrow the check
  - [ ] 1.2 Redefine `handle_new_user` inserting `approved` (copy 0006 §5, one change)
  - [ ] 1.3 `profiles_protect_columns` trigger (D1) — blocks `id`, `username`, `status` for non-null `auth.uid()`
  - [ ] 1.3a Consent columns, `CONSENT_REQUIRED` in `handle_new_user`, and the extended protect trigger (design D7, D8) — _Requirements: 8.5–8.7_
  - [ ] 1.4 Apply twice on the branch (idempotency); apply to production only after 1.5 passes
  - [ ] 1.5 SQL tests: a direct `signUp`-shaped insert with no consent raises `CONSENT_REQUIRED`; with consent it succeeds and stamps `consented_at`; a tenant update of `consented_at`/`consent_version` raises. Then: as an authenticated user, `update profiles set status='approved'` and `set username='admin'` both raise; a name change succeeds; as the dashboard role both succeed — **this closes G37**

- [ ] 2. Domain and data layer — _Requirements: 2.1, 2.2, 3.7_
  - [ ] 2.1 `ProfileStatus = "approved" | "suspended"`; `toProfileStatus` fails closed to `suspended`; update `ProfileRow`
  - [ ] 2.2 Remove the "no `status` column" console.error branch in `getProfileByUsername` (0006 is applied)
  - [ ] 2.3 `src/lib/admin/paths.ts` and `session.ts` (see design); unit tests incl. P5
  - [ ] 2.4 `getOwnProfile` → `requireOwnProfile`; drop the `pending` mapping
  - [ ] 2.5* Property tests P4, P5, P7

- [ ] 3. Registration — _Requirements: 1.1–1.6_
  - [ ] 3.1 `POST /api/register` returns `{ ok: true, username }` (read back from `profiles`, not echoed)
  - [ ] 3.2 No-session branch: log the Confirm-email error, return a non-success message
  - [ ] 3.3 `RegisterForm` navigates to `adminPath(username)`; remove review copy
  - [ ] 3.3a `/api/register`: require `consent === true`, pass `{ consent: true, consent_version }` in `signUp` metadata, map `CONSENT_REQUIRED` — _Requirements: 8.4_
  - [ ] 3.4 `register/page.tsx` and `PlatformHome` copy: delete "reviewed before they go public" and "Go live once reviewed — checked by a person"; replace the step with an accurate one ("Your page is live the moment you sign up")
  - [ ] 3.5 Delete `PendingNotice`; replace with a `SuspendedNotice` shown only for `suspended`
  - [ ] 3.6 Update route tests for the new response shape

- [ ] 4. Chrome is tenant-scoped (G24–G27) — _Requirements: 4.1–4.8_
  - [ ] 4.1 `TenantFrame` and `PlatformFrame`; remove `SiteFrame`'s pathname sniffing
  - [ ] 4.2 `Navbar`, `Footer`, `CommandPalette` take `profile: Profile`; delete every `?? settings.*`
  - [ ] 4.3 `MaskReveal`, `HeroMobile`, `HeroOverlay`: take `profile`; derive marquee/role text from `name`/`role`; neutral Empty State when no images; remove `/images/p2,p3` fallbacks and the preloads for them
  - [ ] 4.4 Tenant home writing section ← `getBlogsByUsername`; omit when empty; remove `defaultSlides`
  - [ ] 4.5 Delete `SettingsProvider`, root `getSettings()` call, `TEXT_LINE1/2`, `ROLES`
  - [ ] 4.6 Tenant metadata: no `SITE.*` fallback; per-tenant `opengraph-image` under the tenant route
  - [ ] 4.7 Empty portfolio → `noindex` (R2.5)
  - [ ] 4.8 **Test P3:** render tenants X and Y with disjoint data; assert neither HTML contains the other's strings or any Owner Data string; plus a grep-test that `(portfolio)` and its components import none of the Owner Data symbols (Invariant 21)
  - [ ] 4.9 Confirm `/` and `/register` still render without a profile

- [ ] 5. Move the CMS to `/:username/admin` (G30–G32) — _Requirements: 3.1–3.9_
  - [ ] 5.1 Create `(portfolio)/[username]/admin/` with its own bare layout (D4); move pages with `git mv` to keep history
  - [ ] 5.2 Admin layout: `requireOwnProfile()`; no session → `/login`; mismatch → redirect to own sub-path (D5); unknown → `notFound()`
  - [ ] 5.3 Replace every `"/admin…"` literal with `adminPath()` — work from `grep '"/admin' src`; includes `revalidatePath`, forms, `AdminNavbar` (takes `username`), `safe-redirect` fallback, middleware
  - [ ] 5.4 `/admin` → redirect to `/{own}/admin` or `/login`; `/login` post-sign-in default → own panel
  - [ ] 5.5 Proxy: gate `/:username/admin/*` using `isTenantSegment`; keep `/admin/login` redirect stub
  - [ ] 5.6 Update `AdminNavbar/index.test.ts` to check hrefs against the new tree
  - [ ] 5.7 "View site" → `/{own}`
  - [ ] 5.8 **Test P1/R6.1:** two users; A requests B's path → redirected, no B data; plus a test asserting no `lib/admin` function takes a username (P7)

- [ ] 6. Fill the input gaps (G28, G29, G32) — _Requirements: 5.1–5.5_
  - [ ] 6.1 About scenes admin: list/new/edit, `user_id`-scoped, reuse `ReorderableList`; link in `AdminNavbar`
  - [ ] 6.2 Remove `url`, `homeShowTools`, `homeShowBlog`, `stat` from `SettingsInput`/UI, or add columns (decide; record in decisions.md)
  - [ ] 6.3 Real dashboard counts (`count: "exact", head: true`, scoped by `user_id`)
  - [ ] 6.4 First-run checklist on an empty tenant
  - [ ] 6.5 Resolve G22 (tools vs tech-stack) before `/:username/tools` is advertised to new users

- [ ] 7. Legacy cleanup (G33, G23) — only after 4 and 5
  - [ ] 7.1 Delete `getListPosts`, `getPostById`, the `posts` branch of `reorderEntities`
  - [ ] 7.2 Delete the dead single-owner read layer listed in G23, and `default.ts` seed data nothing reads
  - [ ] 7.3 Drop `*.bak` entries from `tsconfig.json`, delete the `.bak` files

- [ ] 9. Consent, legal pages and the privacy contact (G38–G41, G46) — _Requirements: 8.1–8.11, 9.1–9.8_
  - [ ] 9.1 `src/lib/consent.ts` (`CONSENT_VERSION`, `needsConsent`); add `consentedAt`/`consentVersion` to `Profile`, `ProfileRow` and the mapper
  - [ ] 9.2 `ConsentCheckbox` in `RegisterForm`: unticked, links, disabled submit until ticked
  - [ ] 9.3 `/terms` and `/privacy` pages rendering the operator's text; add both to `ROOT_STATIC_SEGMENTS`; `routes.test.ts` must pass
  - [ ] 9.4 `/contact` page: `ContactForm` with no `username`, topic select (allow-listed server-side), unavailable-state when unconfigured (R9.7)
  - [ ] 9.5 `PlatformFooter` with Terms · Privacy · Contact on `/`, `/register`, `/login`, `/terms`, `/privacy`, `/contact`
  - [ ] 9.6 `ConsentGate` in the admin layout + `acceptConsent` action (service role, server clock); until accepted only the prompt, sign-out, Delete account and `/contact` are reachable — existing accounts included
  - [ ] 9.7 Link `/contact` from the admin settings page and from the consent text
  - [ ] 9.8 Tests: checkbox gating; route rejects missing consent; gate shows for null and stale versions and not for current; `/contact` posts without a username and the handler routes it to `CONTACT_TO_EMAIL`
  - [ ] 9.9 Copy review: nothing user-facing claims legal compliance or promises a response time (R8.10, 9.5)

- [ ] 10. Permanent account deletion (G42, G43, G46) 🔒 branch project only — _Requirements: 10.1–10.15_
  - [ ] 10.1 `src/lib/admin/account.ts`: `deleteOwnAccount({ confirmUsername, password })` — session user → username compare → fresh-client password check → purge `media/{uid}/**` in batches → `auth.admin.deleteUser` → sign out → revalidate
  - [ ] 10.2 Per-user rate limit (reuse `createRateLimiter`)
  - [ ] 10.3 `DeleteAccountDialog` (a11y per design) and the Danger zone in `AdminSettings`
  - [ ] 10.4 Missing service-role key → dialog replaced by a pointer to `/contact`; never a fallback delete
  - [ ] 10.5 Post-delete landing: `/` with a one-line confirmation
  - [ ] 10.6 Unit tests with a mocked Supabase: wrong username → nothing called; wrong password → nothing deleted; storage failure → `deleteUser` not called; success order is storage → auth; the action's signature has no id (R6.2c)
  - [ ] 10.7* Property tests P9, P10
  - [ ] 10.8 🔒 On the branch: two users, content + uploaded file each; delete A; assert A is gone from `auth.users`, every table and `storage.objects`, B untouched, and `/A` is 404 (R7.4)
  - [ ] 10.9 Privacy text states what "permanent" does not cover (R10.14)

- [ ] 11. Verification
  - [ ] 11.1 Full gate: typecheck, lint (baseline 9 warnings, no new), test, build
  - [ ] 11.2 🔒 On the branch project: register → arrive at `/{username}/admin` signed in → `/{username}` 200 — _R7.1_
  - [ ] 11.2a 🔒 A signup with consent unticked is refused by the form, by the route, **and** by a direct `signUp` call
  - [ ] 11.3 🔒 Register a second user; each opens the other's path and is redirected; each tries the G37 update and is refused — _R7.2_
  - [ ] 11.4 Visual check of two fresh tenants: footer, hero, marquee, link preview show only their own values
  - [ ] 11.5 Apply `0007` to production (operator), re-run 8.2 once with a throwaway email, then delete that user in the dashboard
  - [ ] 11.6 Update steering docs in the same change: mark G24–G46 fixed or accepted, finalise invariants 21–27

## Task Dependency Graph

```mermaid
flowchart TB
  t0["0 operator + branch + gate"] --> t1["1 migration 0007"]
  t1 --> t2["2 types and paths"]
  t2 --> t3["3 registration"]
  t2 --> t4["4 tenant chrome"]
  t2 --> t5["5 admin move"]
  t3 --> t8
  t4 --> t6["6 input gaps"]
  t5 --> t6
  t4 --> t7["7 cleanup"]
  t5 --> t7
  t6 --> t8["11 verification"]
  t7 --> t8
  t1 --> t9["9 consent + /contact"]
  t9 --> t3
  t2 --> t10["10 account deletion"]
  t9 --> t10
  t10 --> t8
```

## Notes

- **Numbering is not execution order.** Groups 9 and 10 were added after 1–8; the graph above is authoritative. Group 9 precedes group 3 (registration needs the consent field), and 3.3a depends on 9.1.

- **Deletion is the first code that destroys user data.** Nothing in groups 10 runs against production except the operator's single throwaway-account check (11.5). AGENTS.md: do not delete anything on the live project.
- Group 9 must ship **with or before** the consent text goes live, and `/contact` (9.4) before the consent promise does (R8.11).
- G44 (no password reset / email change) is **out of scope** here but makes deletion's password check and the privacy contact load-bearing; schedule it next.
- **Task 1.3 is independent of the whole feature** and fixes a hole that exists
  in production now. If the rest slips, ship it alone.
- Tasks 4 and 5 are independent of each other and can be separate PRs; 4 is the
  one visitors can see.
- `reserved_usernames` needs no change: `/:username/admin` is nested, and root
  `admin` is already reserved.
- Do **not** re-enable `PendingNotice` "temporarily" for abuse. Suspension is the
  mechanism.
