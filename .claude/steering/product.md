# Product

**next-0000 is a multi-tenant portfolio platform.** Anyone can register; each
user gets their own public portfolio at `/:username` and their own
admin panel at `/:username/admin` to customise it, immediately. There can be many users.

This document describes the **target product** and marks precisely how far the
code is from it. Both matter: the target is what you are building toward, and
the gap is what you will trip over.

**Self-service, instant, per-username.** Registering takes one form and lands
the user in their own admin panel with a live portfolio — no review, no
approval ([ADR-020](./decisions.md#adr-020--open-registration-instant-publication-no-review)).
The admin panel is addressed by username, `/:username/admin`, and nobody can
open another tenant's ([ADR-021](./decisions.md#adr-021--the-admin-panel-lives-under-the-tenants-own-path)).
Everything on a portfolio — header, footer, hero, body — is that tenant's own
data, entered in their own admin panel.

| | Target | Code today | Notes |
|---|---|---|---|
| Tenancy, `/:username/*` | many users, own portfolios | ✅ built, live | verified against the live project (`fbd1604`) |
| `/` | platform homepage | ✅ | copy still promises human review — [G34](./current-state.md#direction-change--2026-12-19-self-service-instant-per-username) |
| Registration | form → instant access | ⚠️ built for the **waitlist** | `pending` default, 404 until approved, review copy; needs `0007` |
| Immediate sign-in after signup | session on signup | ❓ **unverified** | depends on Supabase *Confirm email* being **off** — G35 |
| Admin address | `/:username/admin` | ❌ is `/admin` | G30, G31 |
| Admin isolation | path ≠ session → turned away | ⚠️ data layer isolated; **no path guard** | G30 |
| Portfolio = tenant data only | header, footer, hero, body | ❌ footer, palette, hero, writing section leak the owner | G24–G26 |
| Every field editable | admin input → page | ⚠️ About scenes, stats, home toggles have no input | G29 |
| Consent at signup | explicit, recorded, DB-enforced | ❌ | G38, G39 — and the form alone is bypassable |
| Contact the administrator | `/contact` | ❌ | G40 |
| Delete account | self-service, permanent, own account only | ❌ | G42 |
| Job recommendations | opt-in, skills + location filtered, AI-assisted | ❌ | G47–G55 |
| Contact delivery | to each tenant | ✅ | needs a verified Resend domain (task 8.0) |
| Root portfolio pages removed | `/about`, `/contact`, `/blog` gone | ✅ commit `956834b` | — |

The right-hand column is the one that matters. Where the table says ❌ or ⚠️,
[current-state.md](./current-state.md#direction-change--2026-12-19-self-service-instant-per-username)
has the exact file and line, and
[`specs/instant-tenant-portfolio`](../specs/instant-tenant-portfolio/requirements.md)
has the work.

---

## Two audiences, two surfaces

```mermaid
flowchart TB
  visitor["Prospective user"]
  tenant["Registered tenant"]
  reader["Portfolio visitor"]

  subgraph platform["Platform surface — root"]
    home["/<br/><i>homepage: 3D hero, value prop, CTA</i>"]
    reg["/register<br/><i>instant signup</i>"]
    login["/login<br/><i>tenant sign-in</i>"]
    admin["/:username/admin/*<br/><i>tenant's own CMS</i>"]
  end

  subgraph tenantsurface["Tenant surface — /:username"]
    tp["/:username<br/><i>hero + projects</i>"]
    ta["/:username/about"]
    tc["/:username/contact"]
    tb["/:username/blog<br/>/:username/blog/[slug]"]
  end

  visitor --> home --> reg
  tenant --> login --> admin
  admin -.->|"edits"| tenantsurface
  reader --> tp & ta & tc & tb
```

The root is **the product**. The `/:username` tree is **what the product
produces**. Nothing at the root serves one particular person's portfolio.

---

## Routes

### Platform surface

| Route | Purpose | Status |
|-------|---------|--------|
| `/` | Platform homepage: value proposition, register/login CTA, live tenant showcase | ✅ Built. The 3D hero is still [`specs/landing-3d-experience`](../specs/landing-3d-experience/requirements.md) |
| `/register` | Registration; ends signed in and inside the tenant's own admin | ⚠️ Built — honeypot, rate limit, Turnstile, username policy. Ends at `/admin`, and only if email confirmation is off |
| `/login` | Tenant sign-in | ✅ Built. `/admin/login` is a permanent redirect to it |
| `/admin` | **Entry point only**: redirects to `/{own-username}/admin`, or to `/login` | ❌ Today it *is* the dashboard — ADR-021 |
| `/:username/admin/*` | The tenant's own content CRUD, owner only | ❌ Pages exist at `/admin/*`: `projects`, `blog`, `tools`, `testimonials`, `settings`, all owner-scoped. **About scenes have no page** — so `/:username/about` cannot be authored (G29) |
| `/contact` | **Contact the system administrator** — report incorrect data, privacy requests, anything else. Posts to `/api/contact` with no `username` | ❌ deleted in `956834b`; restored by ADR-022 (G40) |
| `/:username/admin/jobs` | The tenant's job matches, preferences and private sources — never public, never visible to another tenant | ❌ job-recommendations |
| `/api/jobs/{crawl,match,digest,unsubscribe}` | Cron-driven (bearer secret) and one-click unsubscribe (signed token) | ❌ |
| `/terms`, `/privacy` | The terms and privacy policy the registration consent points to. Text is the operator's/counsel's | ❌ G39 |
| `/api/contact` | Contact form handler | ✅ Resolves each tenant's own verified address; the platform form at `/contact` still uses `CONTACT_TO_EMAIL` |
| `/api/register` | Registration handler | ✅ Built |

### Tenant surface

All live, under the invisible route group `src/app/(portfolio)/[username]/`.

| Route | Content |
|-------|---------|
| `/:username` | Profile hero + published projects |
| `/:username/about` | ScrollyTelling scenes + timeline |
| `/:username/contact` | Profile socials + contact form |
| `/:username/blog` | Published posts from `blogs`, newest first |
| `/:username/blog/[slug]` | One post, Markdown rendered |

Unknown username → `notFound()`, with no title, OpenGraph, or canonical.

**Every pixel on these routes is the tenant's.** That includes the navbar, the footer, the command palette, the hero marquee and role roller, the home page's writing section, and the link-preview card. If a field is empty the page shows an empty state or omits the block — it never substitutes the platform owner's value. This is the property [G24–G27](./current-state.md#direction-change--2026-12-19-self-service-instant-per-username) show is currently false.

### Deleted from the root

`/about`, `/contact`, `/blog`, and `/blog/[slug]` currently serve the primary
owner. **In the target product they are removed.** The root belongs to the
platform; portfolio content lives only under `/:username/*`.

This is a deliberate decision — see
[ADR-015](./decisions.md#adr-015--the-root-is-the-platform-not-a-portfolio). It
also keeps the reserved-username list short, which matters because of the
collision risk below.

---

## Username reservation — a correctness problem, not a nicety

`/:username` is a **top-level dynamic segment**. Next.js resolves static routes
before dynamic ones, so any username matching a static route produces a tenant
whose portfolio is permanently unreachable.

Signing up with `admin@example.com` derives the username `admin`. `/admin` is a
static route. That user's registration succeeds and their portfolio **can never
be served** — with no error anywhere.

The reserved list must at minimum cover every root path:

```
admin  api  register  login  _next  favicon.ico
opengraph-image  robots.txt  sitemap.xml
```

plus names that are obvious land mines if the platform ever grows a page there:

```
about  contact  blog  tools  settings  dashboard  pricing  terms
privacy  docs  help  support  new  edit  static  assets  public  www  mail
```

**`handle_new_user()` in `supabase/migrations/0005_multi_tenant.sql` does not
check any of this.** It resolves collisions only against existing `profiles`
rows, with a numeric suffix. Two further defects in the same function:

- **No slug sanitisation.** `split_part(new.email, '@', 1)` happily yields
  `john.doe+test`, producing `/john.doe+test`.
- **No case normalisation**, while `profiles_username_idx` is a plain unique
  index. `John@x.com` and `john@x.com` become two distinct tenants whose URLs
  differ only by case.

All three are addressed by
[`specs/platform-homepage-signup`](../specs/platform-homepage-signup/requirements.md),
Requirement 3.

---

## Registration and instant access

**Open registration, immediate publication.** There is no review step.

```mermaid
stateDiagram-v2
  [*] --> live : submits /register — session issued, portfolio served
  live --> suspended : operator sets profiles.status in Supabase (abuse only)
  suspended --> live : operator reverses it
```

| State | Can sign in? | `/:username/admin` | `/:username` |
|-------|--------------|--------------------|--------------|
| `approved` (default; "live") | yes | full CMS, own data only | live |
| `suspended` | yes | full CMS, with a notice | `notFound()` |

`profiles.status` survives as a **takedown switch**, not a review queue: new rows
are born `approved`. There is no "awaiting approval" state, no notice, and no copy
promising a person checks anything. See
[ADR-020](./decisions.md#adr-020--open-registration-instant-publication-no-review)
— including the accepted cost, that spam and squatted usernames become possible.

**What "instant" requires.** The user is signed in by the same request that
creates the account, then sent to `/{username}/admin`. That works only while
Supabase Auth's *Confirm email* setting is **off**. If it is on, `signUp` returns
no session and the user is stranded at a "check your inbox" message — see
[G35](./current-state.md#direction-change--2026-12-19-self-service-instant-per-username).

**What a new tenant sees first.** Their portfolio is live and nearly empty:
`handle_new_user` fills `username`, `name` (derived from the username) and
`email`; everything else is blank. The admin therefore opens with a first-run
checklist (profile → hero images → first project), and the public page renders
honest empty states for what is not yet filled in. Newly created, still-empty
portfolios are `noindex`.

---

## Consent, privacy and account deletion

### Consent at registration

The register form shows an **unticked** checkbox: *I agree to the Terms and the
Privacy Policy*, each linked, plus a sentence stating that:

- the platform protects the holder's private information and handles it in line
  with the regulations that apply;
- the holder keeps ownership of their account and what they publish;
- **inaccurate data can be reported to the system administrator promptly**, with a
  link to `/contact`.

The submit button stays disabled until it is ticked, and **the database refuses
the account without it** — a direct `signUp` call gets `CONSENT_REQUIRED`
(G38). The server stamps `profiles.consented_at` and `consent_version`; the
tenant cannot edit either. When the version in code moves on, every account sees
a blocking re-consent prompt on its next visit to the admin, and accounts that
predate the feature see it too (G41).

The legal text is not written in this repo —
[ADR-022](./decisions.md#adr-022--explicit-consent-at-registration-and-a-privacy-contact)
says why and what it must be able to *do*.

### Correcting data

| What is wrong | How the user fixes it |
|---------------|----------------------|
| Anything in their profile or content | themselves, in the admin |
| Their login email or password | **not possible yet** (G44) — through `/contact` |
| Their username | not possible by design (invariant 24) — through `/contact` |
| Their consent record | through `/contact` |

`/contact` is the "report a discrepancy" channel the consent text promises. It
reaches the operator at `CONTACT_TO_EMAIL`, never a tenant.

### Deleting an account

In the admin settings, a *Danger zone* offers **Delete account**. It opens a
confirmation dialog:

```
┌──────────────────────────────────────────────────────────┐
│  Delete your account permanently?                        │
│                                                          │
│  This will destroy, and cannot be undone:                │
│   • your account and sign-in                             │
│   • your portfolio at  /alice                            │
│   • all projects, posts, testimonials, tools, About      │
│     scenes and every file you uploaded                   │
│                                                          │
│  The address /alice will become available to anyone.     │
│                                                          │
│  Type your username to confirm:   [ alice          ]     │
│  Your password:                   [ ••••••••       ]     │
│                                                          │
│  [ Cancel ]            [ Delete my account ] (disabled   │
│                          until the username matches)     │
└──────────────────────────────────────────────────────────┘
```

It deletes **the signed-in user's own account and nothing else**: the action takes
no account identifier, so there is no way to name someone else's — see
[ADR-023](./decisions.md#adr-023--self-service-permanent-account-deletion), which
also records what "permanent" does not cover (provider backups, emails already
sent) and why the username is released at once.

---

## Job recommendations

A tenant can switch on notifications for jobs related to what their portfolio
says they do. It is **off until they turn it on**, and turning it on is a
separate, explicit consent
([ADR-024](./decisions.md#adr-024--job-recommendations-crawl-once-match-per-tenant-opt-in)).

**What the tenant controls** (admin → Jobs → Preferences):

| Setting | Meaning |
|---------|---------|
| Skills | An editable list (max 30), *suggested* from their project technologies and tools — never filled in silently |
| Locations | One or more places ("Jakarta", "Singapore"), plus **Remote** and **Anywhere** switches. At least one must be set to enable |
| Minimum match | How relevant a job must be to notify |
| Frequency | Daily or weekly digest |
| Email | Off by default; in-app notifications are always available while enabled |
| Own sources | Up to 5 careers pages / feeds of their own, private to them |

**What they get.** An inbox of matches, each showing title, company, location, a
short excerpt, *why it matched* (which skills), and a link to the original posting;
a badge in the admin navigation; and, if enabled, a digest email with a one-click
unsubscribe. Every match is labelled as automatically generated.

**What the platform does behind it.** The operator keeps a list of job sources.
A scheduled job crawls them politely, extracts postings (structured data first, AI
for unstructured pages), and stores them once for everyone. A second job matches
each opted-in tenant's *location rule first, skills second, model third*, and
records matches. See [architecture.md](./architecture.md#job-recommendation-pipeline).

**What it never does.** Send the model a tenant's name, email, bio or content —
only skills, locations and a job excerpt. Show one tenant another's matches or
preferences. Crawl a URL the guard rejects. Invent a posting or a link. Keep
matches after the tenant turns it off or deletes their account.

**Honest limits.** Postings may be stale or wrongly parsed. Coverage is exactly the
sources enabled; there is no claim to "the whole web". Sources whose terms forbid
automated access are not enabled.

---

## Content model

Each tenant owns their rows. `profiles.id` **is** the tenant identity — it
equals `auth.users.id`, with no surrogate key.

```mermaid
erDiagram
  auth_users ||--|| profiles : "1:1, id is shared"
  profiles ||--o{ projects : user_id
  profiles ||--o{ testimonials : user_id
  profiles ||--o{ about_scenes : user_id
  profiles ||--o{ blogs : user_id

  profiles {
    uuid id "= auth.users.id"
    text username "UNIQUE, the URL slug"
    text status "approved (default) | suspended — takedown only"
    timestamptz consented_at "server-stamped, tenant cannot edit"
    text consent_version "which terms they accepted"
    text name
    text role
    text email "PUBLIC DISPLAY ONLY - tenant-editable, not a delivery target"
    text social_github
    text hero_back_url
    text cv_url
  }
  projects {
    uuid id
    uuid user_id
    text slug
    bool published
    int sort_order
  }
  testimonials {
    uuid id
    uuid user_id
    text quote
    bool published
  }
  about_scenes {
    uuid id
    uuid user_id
    int scene_order
  }
  blogs {
    uuid id
    uuid user_id
    text slug "UNIQUE per (user_id, slug)"
    text content "markdown"
    bool published
    timestamptz published_at
  }
```

`profiles.status` was added by `0006_platform_signup.sql` (**applied**) with a `pending`
default and `pending | approved | rejected` values. Migration `0007` (planned in
[`specs/instant-tenant-portfolio`](../specs/instant-tenant-portfolio/design.md))
changes the default to `approved`, backfills `pending`, and narrows the values to
`approved | suspended`.

### Per-tenant tables

| Table | Scoped by | Domain type |
|-------|-----------|-------------|
| `profiles` | `id = auth.uid()` | `Profile` |
| `projects` | `user_id` | `Project` |
| `testimonials` | `user_id` | `Testimonial` |
| `about_scenes` | `user_id` | `AboutScene` |
| `blogs` | `user_id`, unique `(user_id, slug)` | `BlogPost` |

### Single-owner legacy tables

These predate multi-tenancy and have **no `user_id`**. They are a liability in a
many-user product: whatever is in them appears to be shared, and nothing in the
schema says who owns them.

| Table | Problem | Direction |
|-------|---------|-----------|
| `site_settings` | Singleton `id=1`. Superseded by `profiles`. | Retained for rollback; stop reading it once `0010` merges |
| `posts` | Single-owner blog. Superseded by `blogs`. | Decide: migrate rows into `blogs` with a `user_id`, or drop |
| `tools` | **Resolved** — now per-tenant (`user_id`, `0005`). See [G22](./current-state.md#g22--the-tools-table-means-two-different-things) for the remaining two-meanings problem. | — |

### RLS

| Table | Anonymous | Authenticated |
|-------|-----------|---------------|
| `profiles` | read any row — portfolios are public | read/write own row, `auth.uid() = id` |
| `projects`, `testimonials`, `about_scenes`, `blogs` | read `published = true` | read/write own rows via `user_id` |
| `storage.objects` (`media`) | read all | write only under `{auth.uid()}/` |

RLS is the **last** line, not the only one. Every admin write also calls
`requireAdmin()` first — see
[ADR-007](./decisions.md#adr-007--requireadmin-in-addition-to-rls).

---

## Tenant isolation

With many users, cross-tenant leakage becomes a live risk class rather than a
theoretical one. Four controls, all of which must hold:

| Control | Mechanism | Where |
|---------|-----------|-------|
| Read isolation | every public query filtered by `username` → `user_id` | `src/lib/queries-by-user.ts` on `0010` |
| Write isolation | RLS `user_id = auth.uid()` + `requireAdmin()` | migration + `src/lib/admin/queries.ts` |
| Storage isolation | uploads confined to `{auth.uid()}/` prefix | storage RLS on `0010` |
| Metadata isolation | every tenant page generates its own title, OG, canonical — **with no fallback to the owner's values** | per-page `generateMetadata` (fallbacks are G27) |
| Chrome isolation | header, footer, command palette and hero read the *route's* profile, never the root's `getSettings()` | **not yet — G24, G25** |
| Admin addressing | `/:username/admin` compared against the session; a mismatch is turned away | **not yet — G30**, ADR-021 |

The contact-form hole (G11) is closed. The two rows marked *not yet* are the
open isolation work.

---

## Graceful degradation

`isSupabaseConfigured` gates everything.

| When unconfigured | Behaviour |
|-------------------|-----------|
| Platform homepage | Renders from static copy — it has no tenant data to miss |
| `/:username` | All `*ByUsername` queries return `null`/`[]`. **No seed fallback** — multi-tenancy requires a live DB |
| `/register`, `/login` | Must state that signup is unavailable rather than failing silently |
| `/admin`, `/:username/admin` | `<SetupNotice>` with setup instructions |

The seed data in `src/lib/default.ts` (607 lines) exists for the single-tenant
model. In the target product it only serves the platform homepage, if anything.
**Its future is an open question** — most of it describes one specific person's
portfolio.

---

## Contact form

`POST /api/contact` (`src/app/api/contact/route.ts`), five ordered layers:

1. **Honeypot** — hidden `company` field; if filled, return `{ ok: true }` and drop.
2. **Rate limit** — per-IP, 5 per 10 minutes, in-memory. Per-instance on serverless; see [ADR-011](./decisions.md#adr-011--in-memory-per-ip-rate-limiting).
3. **Validation** — name ≤100, valid email ≤200, subject ≤150, message 10–5000. Re-checked server-side.
4. **Turnstile** — verified against Cloudflare. Skipped when the secret is unset, **except** in production with a site key present, where it fails closed.
5. **Resend** — email delivered, `replyTo` the sender, all values HTML-escaped by `escapeHtml()`.

Responses are always `{ ok: boolean, error?: string }`. Status codes: 400 bad
JSON or failed captcha, 422 validation, 429 rate limited, 500 unconfigured, 502
upstream failure.

> ⚠️ **Step 5 is not tenant-aware.** It sends to the single `CONTACT_TO_EMAIL`
> environment variable. On branch `0010`, `/:username/contact` renders this same
> form, so **a message intended for any tenant arrives at the platform owner's
> inbox** — and the tenant never learns someone tried to reach them.
>
> The fix is to accept the tenant's `username` and resolve the recipient from
> **`auth.users.email`** — *not* from `profiles.email`, which is tenant-editable
> free text, empty for every newly registered tenant, and a way to make the
> platform deliver visitor-composed mail to a third party from its own verified
> domain. It also requires a **verified Resend sender domain**: the
> `onboarding@resend.dev` fallback in the handler today only delivers to the
> Resend account owner and returns 403 for anyone else.
>
> Tracked as [G11](./current-state.md#g1--apinotify-does-not-exist);
> specified in [`specs/platform-homepage-signup`](../specs/platform-homepage-signup/design.md),
> decisions D5 and D5a.

---

## Analytics

- **Vercel Analytics** — `<Analytics />` in the root layout. Works.
- **Custom beacons** — `notifyVisit()` / `notifyCV()` POST to `/api/notify`.
  **That route does not exist** ([G1](./current-state.md#g1--apinotify-does-not-exist)).
  In a multi-tenant product these also need a tenant dimension, or per-tenant
  view counts are impossible.
- **Telegram** — documented in `.env.local.example`, **not wired** in `src/`.

---

## SEO

- `metadataBase` from `NEXT_PUBLIC_SITE_URL`.
- **Per-tenant metadata must never be shared.** Each `/:username` page derives
  its own title, description, OpenGraph, and `alternates.canonical` from the
  resolved `Profile`. Title format: `{name} – {role}`; posts use
  `{post.title} – {name}`.
- The root title template is now the `PLATFORM` constant; its name is still a
  placeholder.
- JSON-LD: `Person` + `WebSite` in the root layout today, describing the owner.
  On the platform homepage this should become `WebSite` / `SoftwareApplication`;
  `Person` and `ProfilePage` belong on tenant pages.
- All structured data goes through `jsonLdHtml()`, which escapes `<` to
  `<`. **Never use bare `JSON.stringify` with `dangerouslySetInnerHTML`** —
  tenant-authored content is untrusted input.
- `/admin` and `/:username/admin` are `robots: { index: false, follow: false }`.
- `revalidate = 60` on all public pages.
- No `robots.ts` and no `sitemap.ts` exist. A multi-tenant sitemap should
  enumerate live (`status = 'approved'`) tenants that have entered content —
  and portfolios still empty after signup are `noindex` (ADR-020).
