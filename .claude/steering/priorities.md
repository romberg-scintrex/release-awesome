# Priorities

Every open gap in [current-state.md](./current-state.md), ranked into four tiers
and ordered inside each. Written 2026-12-20; re-rank when gaps close.
Fixed or obsolete gaps are omitted: G2, G5, G10, G11, G13–G15, G17, G18, G19,
G20, G21 (and G3, nearly done in its spec).

## How the tiers are defined

| Tier | Means | Rule of thumb |
|------|-------|---------------|
| 🔴 **Critical** | A live security or legal exposure, **or** it blocks the product's core promise (register → own admin → own portfolio). Nothing else ships on top of an open Critical item. | Do now, in this order |
| 🟠 **High** | Required by the stated goals but not an emergency; usually large or touching many files. | Next, after Critical |
| 🟡 **Medium** | Real value or real debt, but the product works without it; includes the new job-recommendation feature. | Schedule |
| 🟢 **Small** | Low risk and low effort. Do opportunistically, or as filler between big tasks. | Batch |

**Effort**: **S** under half a day, 1–3 files · **M** 1–2 days, one subsystem ·
**L** multi-day, many files or a data/flow change.

## 🔴 Critical — do these first, in this order

| # | Gap(s) | What | Effort | Why it is first | Spec task |
|---|--------|------|--------|-----------------|-----------|
| C1 | **G56** | Drop the `to authenticated … with check (true)` write policies on `site_settings` and `posts`; nothing writes them from a client any more. First run `select * from pg_policies …` on the live project to confirm. | **S** | Live now. One request from any signed-up user defaces every tenant's footer/hero and the owner's contact details. Smallest fix on the list. | new — add to `0007` §0 |
| C2 | **G37** | `profiles_protect_columns` trigger so a tenant cannot change `status`, `username`, `id` (and, with C4, the consent columns). | **S** | Live now. Self-approval today; self-unsuspend and reserved-name hijack tomorrow. A single trigger. | `instant-tenant-portfolio` 1.3 |
| C3 | **G35**, **G38** (CAPTCHA half) | **Operator, no code:** turn Supabase *Confirm email* **off**; enable Supabase's own CAPTCHA protection. | **S** (5 min) | Without the first, "register → straight into admin" cannot work whatever the code does. Zero risk, zero code. | `instant-tenant-portfolio` 0.1, 0.2a |
| C4 | **G34**, **G38/G39** (trigger half), **G40** | Migration `0007`: `status` default `approved`, backfill, `suspended`; `handle_new_user()` inserts `approved` **and rejects signup without consent**. Then the code: remove `PendingNotice` and the "reviewed by a person" copy, consent checkbox, `/terms` `/privacy`, restore `/contact`, return `username` from `/api/register`. | **M** | Today a new user gets a **404 at their own address**. This is the feature. Ship C1+C2+C4 in one migration — one apply, one review. *Blocked on you for the Terms/Privacy text and `CONSENT_VERSION`.* | `instant-tenant-portfolio` 1, 2, 3, 9 |
| C5 | **G24, G25, G26** | Make the chrome tenant-scoped: footer, navbar, palette, hero take the route's `Profile` as a prop; delete `SettingsProvider`, `TEXT_LINE1/2`, `ROLES`, `defaultSlides`, the `/images/p2,p3` fallbacks; writing section ← the tenant's blogs. | **L** | Every visitor to every tenant sees *the owner's* name, email and socials. It is the headline break of "portfolio = the tenant's own data", and it makes C1 matter (the same data). | `instant-tenant-portfolio` 4 |

**Critical is five work items, three of them S.** C1–C3 together are under a day
and close two live holes; do them before anything else, even before deciding the
rest.

## 🟠 High

| # | Gap(s) | What | Effort | Notes | Spec task |
|---|--------|------|--------|-------|-----------|
| H1 | **G50** (= task 8.0) | **Operator:** verify a Resend sender domain; set `CONTACT_FROM_EMAIL`. | **S** | Until then **every tenant's contact form fails in production** (the `onboarding@resend.dev` fallback is gone) and `/contact` cannot deliver. Also gates the digest. | `platform-homepage-signup` 8.0 |
| H2 | **G30, G31** | Move the CMS to `/:username/admin`; path-vs-session redirect; `/admin` becomes an entry point; replace 24 files' `"/admin…"` with `adminPath()`. | **L** | Required by the brief. Data isolation already holds (G20 fixed), so this is routing and clarity, not a leak — which is why it is High, not Critical. Mechanical but wide. | `instant-tenant-portfolio` 5 |
| H3 | **G44** | Password reset and email/password change. | **M** | With *Confirm email* off, one mistyped email at signup is unrecoverable and the wrong address silently receives contact mail. Also lets a user re-authenticate for deletion. | not yet a task — add |
| H4 | **G42, G46** (+G43) | Delete account: dialog, typed-username confirm, password, storage purge → `deleteUser`. **Branch project only.** | **L** | Required by the brief and by data-protection duty. First code that destroys user data in a repo that forbids doing so on production. | `instant-tenant-portfolio` 10 |
| H5 | **G41** | Re-consent gate for accounts that predate consent. | **M** | Existing tenants have no record. Ship with or just after C4. | `instant-tenant-portfolio` 9.6 |
| H6 | **G27** | Tenant metadata/OG without owner fallbacks; per-tenant `opengraph-image`. | **M** | A shared link from a new tenant says it is the owner's. Follows C5. | `instant-tenant-portfolio` 4.6 |
| H7 | **G28, G29** | Empty states, first-run checklist, About-scenes admin, settings fields that cannot persist. | **L** | A new tenant otherwise lands on a near-blank portfolio they cannot fully author. | `instant-tenant-portfolio` 6.1–6.4 |
| H8 | **G36** | Abuse mitigations for open signup: `noindex` for empty portfolios, `robots.ts`, sitemap of live tenants with content, documented takedown. | **M** | The replacement for human review (ADR-020). | `instant-tenant-portfolio` 2.5, 4.7 |

## 🟡 Medium

| # | Gap(s) | What | Effort | Notes |
|---|--------|------|--------|-------|
| M1 | **G47–G55** | **Job recommendations** (the whole spec: skills model, fetch guard, crawl, match, digest, UI). | **L** | New feature, not a defect. Needs H1, H2, H4 first. Its own security gaps (G51, G52) are designed in. See [`specs/job-recommendations`](../specs/job-recommendations/tasks.md). Operator items (Anthropic key, source terms, cron plan) can start any time. |
| M2 | **G22** | Resolve "`tools` means two things": split tech-stack from tools, or filter the index. | **M** | Needs a product decision first. Blocks `/:username/tools` being honest for new users and the embedded-tools CSP check (7.2). |
| M3 | **G16, G33** | Drop the legacy `posts` and `site_settings` tables and their code paths, after C1 has locked them. | **M** | Removes the last unscoped write path (`reorderEntities("posts")`). |
| M4 | **G9** | Real rate limiting (Upstash/Vercel) for register and contact. | **M** | In-memory per instance is a weak control now that signup is open and unreviewed (ADR-011). |
| M5 | **G4** | The 78 MB `barong.glb`: compress, move to Storage, delete the source. | **M** | Only matters for the 3D homepage; **must not be committed as-is**. |
| M6 | **G12 / landing-3d** | 3D homepage hero (spec needs re-baseline first). | **L** | Polish, ADR-019. |
| M7 | **G7** | A real README (setup, env, migrations, the admin `SetupNotice` points at it). | **S–M** | Small effort but a doc, hence Medium. |
| M8 | **G8** | Narrow `vitest.config.ts` coverage excludes so the number means something. | **M** | Do before quoting coverage. |
| M9 | **G45** | Hold period / tombstone for deleted usernames. | **M** | Accepted risk (ADR-023); revisit if impersonation appears. |

## 🟢 Small

| # | Gap(s) | What | Effort |
|---|--------|------|--------|
| S1 | **G32** | Replace the dashboard's hard-coded `10/6/4/3` with real counts; "View site" → `/{username}`. | **S** |
| S2 | **G1** | Delete `notify-client.ts` (every beacon 404s) — or implement `/api/notify`. Deleting is the honest minimum. Do **not** reuse the route name for job features. | **S** |
| S3 | **G23** | Delete the dead single-owner read layer (`getAboutScenes`, `getPosts*`, `getTools*`, `seedAboutScenes`, `MarqueeTech`'s `techMarquee`). | **S** |
| S4 | **G6** | Drop the two `.bak` entries from `tsconfig.json` include; delete the `.bak` files; delete `coverage.out`. | **S** |
| S5 | **G12** (name) | Choose the product name and replace `PLATFORM.name`. | **S** *(a decision, not code)* |
| S6 | **G3** (rest) | `embedded-tools-platform` 7.2: production-build CSP check — only after M2. | **S** |
| S7 | — | Remove installed-but-unused dependencies listed in `tech.md`. | **S** |

## Execution order

```mermaid
flowchart TB
  subgraph W0["Wave 0 — operator, no code, today"]
    c3["C3 Confirm email OFF + CAPTCHA"]
    h1["H1 Resend domain"]
    leg["Terms/Privacy text, CONSENT_VERSION"]
  end
  subgraph W1["Wave 1 — one migration, one review"]
    c1["C1 lock site_settings/posts"]
    c2["C2 profiles trigger"]
    c4["C4 0007: approval off + consent in trigger"]
  end
  subgraph W2["Wave 2 — the product works"]
    c4b["C4 code: copy, checkbox, /terms /privacy /contact, username in response"]
    c5["C5 tenant-scoped chrome"]
  end
  subgraph W3["Wave 3 — the brief, completed"]
    h2["H2 admin at /:username/admin"]
    h3["H3 password reset / email change"]
    h4["H4 delete account"]
    h5["H5 re-consent"]
    h67["H6 metadata, H7 empty states + About admin"]
    h8["H8 abuse mitigations"]
  end
  subgraph W4["Wave 4 — later"]
    m1["M1 job recommendations"]
    rest["M2–M9, S1–S7"]
  end
  W0 --> W1 --> W2 --> W3 --> W4
  c4 --> c4b
  h3 --> h4
  h2 --> h4
  h1 --> m1
```

Small items (S1–S4, S7) are independent: slot them between waves whenever a
branch is waiting on review.

## Branch plan

Naming: **`feature/release-awesome/NNNN-<slug>`** — the existing sequential number
(next free is `0012`; `0011` is checked out) plus a kebab-case slug, so the list in
`git branch` reads as the roadmap. One branch = one coherent PR = one priority
item or a tight pair. Existing branches `0000`–`0011` keep their bare names.

Commit subject: **`[<type>-NNNN] <summary>`** with type one of `sec`, `feat`,
`fix`, `chore`, `docs`, `test`. (The log mixes `[feat-0010]` and `feat[0011]`;
use the bracket-first form from now on.)

"Based on" means the branch is cut from that one if it has not merged yet
(stacked); otherwise from the integration branch.

### 🔴 Critical

| Branch | Priority | Scope | Based on |
|--------|----------|-------|----------|
| `feature/release-awesome/0012-security-lockdown` | C1, C2 (+ C3 checklist in the PR body) | migration `0007_security_lockdown.sql`: drop the `site_settings`/`posts` write policies, `profiles_protect_columns` trigger; SQL tests. **Smallest, fastest, ship alone.** | `0011` merged |
| `feature/release-awesome/0013-legal-pages-contact` | C4 (part 1) | `/terms`, `/privacy`, `/contact`, `PlatformFooter`, `ROOT_STATIC_SEGMENTS`. Must precede 0014 so the consent text has somewhere to link | `0012` |
| `feature/release-awesome/0014-instant-signup-consent` | C4 (part 2) | migration `0008_instant_access.sql` (status default, backfill, consent in `handle_new_user`, consent columns in the protect trigger); `/api/register` returns `username`; `ConsentCheckbox`; remove `PendingNotice` and the "reviewed by a person" copy | `0013` |
| `feature/release-awesome/0015-tenant-scoped-chrome` | C5 | `TenantFrame`; footer/navbar/palette/hero take `Profile`; delete `SettingsProvider`, `TEXT_LINE*`, `ROLES`, `defaultSlides`, owner image fallbacks | `0014` (independent of it technically; order is for risk) |

### 🟠 High

| Branch | Priority | Scope | Based on |
|--------|----------|-------|----------|
| `feature/release-awesome/0016-admin-under-username` | H2 | move the CMS to `/:username/admin`, `adminPath()`, path-vs-session redirect | `0015` |
| `feature/release-awesome/0017-account-recovery` | H3 | password reset, change email/password | `0014` |
| `feature/release-awesome/0018-account-deletion` | H4 (+G43, G46) | `deleteOwnAccount`, dialog, storage purge. **Tested on a Supabase branch only** | `0016`, `0017` |
| `feature/release-awesome/0019-reconsent-gate` | H5 | `ConsentGate`, `acceptConsent` | `0014`, `0016` |
| `feature/release-awesome/0020-tenant-metadata-og` | H6 | no owner fallbacks in metadata; per-tenant `opengraph-image` | `0015` |
| `feature/release-awesome/0021-tenant-onboarding` | H7 | empty states, first-run checklist, About-scenes admin, remove unpersistable settings fields | `0016` |
| `feature/release-awesome/0022-signup-abuse-controls` | H8 | `noindex` for empty portfolios, `robots.ts`, sitemap, takedown doc | `0015` |

H1 (Resend domain) and C3 (Supabase settings) are **operator tasks with no branch**.

### 🟡 Medium

| Branch | Priority | Scope | Based on |
|--------|----------|-------|----------|
| `feature/release-awesome/0023-jobs-foundation` | M1 (groups 1–3) | migration `0009_job_recommendations.sql`, pure logic, **fetch guard** — the security boundary, reviewed alone | `0016`, `0018` |
| `feature/release-awesome/0024-jobs-pipeline` | M1 (groups 4–7) | extraction, crawl, match, digest, unsubscribe | `0023` |
| `feature/release-awesome/0025-jobs-admin-ui` | M1 (groups 8–9) | Jobs page, preferences, sources, badge, feature consent | `0024` |
| `feature/release-awesome/0026-tools-vs-techstack` | M2 | settle G22 and the data/route consequence | `0021` |
| `feature/release-awesome/0027-legacy-cleanup` | M3 + S3 | drop `posts`/`site_settings` and the single-owner read layer | `0015`, `0012` |
| `feature/release-awesome/0028-real-rate-limiting` | M4 | shared limiter for register and contact | — |
| `feature/release-awesome/0029-hero-3d-asset` | M5, M6 | compress/move the model, then the 3D hero (spec needs re-baseline first) | `0015` |
| `feature/release-awesome/0030-docs-and-coverage` | M7, M8 | README, honest coverage config | — |

### 🟢 Small

| Branch | Priority | Scope |
|--------|----------|-------|
| `feature/release-awesome/0031-chore-small-fixes` | S1, S2, S4, S7 | real dashboard counts and "View site", delete the dead beacon, `.bak`/`coverage.out`, unused dependencies |
| *(on the owning branch)* | S5 | the product name, whenever it is chosen |
| *(after 0026)* | S6 | CSP check of embedded tools |

Small items may instead ride along on a nearby branch if they touch the same
files (S1 fits `0016`; S3 is already in `0027`).

### Flow

```mermaid
flowchart LR
  b11["0011 (in progress)"] --> b12["0012 security-lockdown"]
  b12 --> b13["0013 legal-pages-contact"]
  b13 --> b14["0014 instant-signup-consent"]
  b14 --> b15["0015 tenant-scoped-chrome"]
  b14 --> b17["0017 account-recovery"]
  b15 --> b16["0016 admin-under-username"]
  b15 --> b20["0020 tenant-metadata-og"]
  b15 --> b22["0022 signup-abuse-controls"]
  b16 --> b21["0021 tenant-onboarding"]
  b16 --> b18["0018 account-deletion"]
  b17 --> b18
  b14 --> b19["0019 reconsent-gate"]
  b16 --> b19
  b16 --> b23["0023 jobs-foundation"]
  b18 --> b23
  b23 --> b24["0024 jobs-pipeline"] --> b25["0025 jobs-admin-ui"]
  b21 --> b26["0026 tools-vs-techstack"]
```

### Things to settle before cutting `0012`

1. **`0011` first.** It is checked out and carries the approval-era work (task 6.4).
   Merge or close it; every branch above assumes it is in.
2. **Integration branch.** `workflow.md` says PRs target
   `feature/release-awesome/0000`, but `current-state.md` baselines on
   `development` and `0010` was merged there. Pick one and keep it; the "based on"
   column assumes the chosen one.
3. **Migration numbers move.** Splitting Wave 1 into two branches makes the old
   single `0007` into `0007_security_lockdown` (0012) and `0008_instant_access`
   (0014), and job recommendations becomes `0009`. The `instant-tenant-portfolio`
   and `job-recommendations` specs still say `0007` and `0008`; reconcile them in
   the first commit of the branch that owns each migration.
4. **Never branch from a branch containing an unreviewed migration** without
   saying so in the PR; migrations here are applied by hand (ADR-001) and cannot
   be reordered once applied.

## What to ask for next

**One instruction covers Wave 1:** *"Write migration `0007` — C1, C2 and C4's
database half — with SQL tests, for a Supabase branch."* It is the smallest change
that closes both live holes and unblocks everything after it, and it needs
nothing from you except the C3 settings and, for the consent text, a
`CONSENT_VERSION` placeholder you replace later.

If you want the lowest-risk first step instead: **C1 alone** (two `drop policy`
statements) takes minutes and removes the most exposed hole.

## What this ranking assumes

- **G56 is read from migration files, not the live database.** Someone may have
  changed those policies in the dashboard; check `pg_policies` first (C1's first
  step).
- **Ranking is by severity first, then effort.** A different goal — for example
  "launch to the public next week" — would move H1 (Resend) and H8 (abuse)
  above H2 (the path move).
- Effort figures are estimates from the file counts in the gap table, not
  measurements.
