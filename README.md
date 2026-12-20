# next-0000

A multi-tenant portfolio platform. Anyone registers; each account gets a public
portfolio at `/:username` and an admin panel at `/:username/admin`. The root (`/`)
is the platform itself - homepage, registration, sign-in - not any one person's
portfolio.

Next.js 16 (App Router), React 19, Tailwind 4, Supabase (Postgres, Auth, Storage),
Vitest. **Next.js 16 has breaking changes from earlier versions** - read the
relevant guide in `node_modules/next/dist/docs/` before touching routing, caching
or metadata.

> Working on the code? Start with [`AGENTS.md`](AGENTS.md) and
> [`.claude/steering/`](.claude/steering/index.md). They are maintained; comments
> and older docs are not.

## Quick start

```bash
npm install
cp .env.local.example .env.local   # then fill it in - see "Environment"
npm run dev                        # http://localhost:3000
```

Without Supabase credentials the public pages render empty and the admin shows a
setup notice. Everything below assumes a Supabase project.

## Set up Supabase

**Use a throwaway project or a Supabase branch for development.** The production
project is not a test bench: reading is fine, but do not create `auth.users` rows
or delete anything there (see `AGENTS.md`).

1. Create a project at [supabase.com](https://supabase.com).
2. Apply the migrations in `supabase/migrations/`, **in numeric order**, in the
   SQL editor or with `psql "$DB_URL" -f <file>`. All are idempotent. Each file's
   header says what it changes and what to check first.

   | Migration | What it does |
   |-----------|--------------|
   | `0001-init` … `0004` | The original single-owner schema: projects, testimonials, blog, tools, About scenes, the `media` bucket |
   | `0005_multi_tenant` | Per-tenant ownership (`user_id`), RLS, `profiles`. **Never edit it** - it is already applied in production |
   | `0006_platform_signup` | `reserved_usernames`, the signup trigger |
   | `0007_security_lockdown` | Closes write access to the legacy tables; protects `profiles` columns |
   | `0008_reserve_releases` | Reserves the `releases` username |
   | `0009_instant_access` | Instant publication and recorded consent (ADR-020, ADR-022) |
   | `0010_tools_surface` | `tools.surface`: tech-stack entries vs. tools (G22) |
   | `0011_drop_legacy_tables` | **Destructive.** Drops `posts` and `site_settings`. Deploy the matching code first and read its header |
| `0012_about_entries` | About section 2: experience and education entries per tenant |

   A fresh install has known rough edges in 0005 (the `tools` upgrade path, G57);
   check [`current-state.md`](.claude/steering/current-state.md) before relying on it.
3. The SQL tests in `supabase/tests/` insert `auth.users` rows, so run them on a
   branch or throwaway project only:
   `psql "$BRANCH_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/0009_instant_access.test.sql`.
   They raise on failure and end with a `NOTICE` on success. (`0007_*` reads
   `posts` / `site_settings`, so it is only valid before `0011`.)
4. **Authentication → Emails**: paste the templates from
   [`supabase/email-templates/`](supabase/email-templates/README.md) and turn on
   *Secure password change* and *Secure email change*. Without them the one-time-code
   steps for password and email changes can be bypassed by a stolen session.
5. Sign-up needs no approval and, by design, no email confirmation (ADR-020).
   Consider Supabase's own CAPTCHA protection for the auth endpoints.

You do **not** create an admin user by hand. Register at `/register`; the signup
trigger creates the profile, and the account lands in its own `/:username/admin`.

## Environment

Copy [`.env.local.example`](.env.local.example). Never commit `.env.local`, and never
give a secret a `NEXT_PUBLIC_` prefix - that ships it to every browser.

| Variable | Required | Purpose |
|----------|----------|---------|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase client (public by design; RLS is the guard) |
| `SUPABASE_SERVICE_ROLE_KEY` | yes (server only) | Username availability, resolving a tenant's contact address, account deletion, consent. Bypasses RLS: only server code reads it |
| `NEXT_PUBLIC_SUPABASE_MEDIA_BUCKET` | no | Storage bucket for uploads (default `media`) |
| `RESEND_API_KEY`, `CONTACT_FROM_EMAIL` | for contact mail | `CONTACT_FROM_EMAIL` must be on a domain verified in Resend, or every tenant's form fails |
| `CONTACT_TO_EMAIL` | for `/contact` | Recipient of the platform-level form only; a tenant's form goes to that tenant |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | for forms | Cloudflare Turnstile on register, contact and recovery. In development use Cloudflare's test keys or leave both empty; add `localhost` to the widget's hostnames otherwise |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` / `KV_REST_API_TOKEN`) | recommended in production | Shared rate limiting (ADR-028). Unset = per-instance, in-memory counters |
| `NEXT_PUBLIC_SITE_URL` | yes in production | Canonical origin for metadata, sitemap and Open Graph |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | no | Search Console token |

## Scripts

| Command | |
|---------|--|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | `tsc --noEmit` (a stale `.next/` can report errors; `rm -rf .next` first) |
| `npm run lint` | ESLint |
| `npm test` | Vitest, once |
| `npm run test:coverage` | Vitest with coverage (see below) |

The definition of done is all four of typecheck, lint, test and build green.

## Tests and coverage

Coverage excludes only tests, type-only files, Next.js entry points
(`layout.tsx`, `page.tsx`, `not-found.tsx`, `opengraph-image.tsx`) and WebGL code
jsdom cannot run - see the comment in [`vitest.config.ts`](vitest.config.ts). It
used to exclude whole directories (the admin library, every layout, Supabase
clients), which made the number look better than the safety net it described. The
honest figure is lower; the least-covered security-relevant file is `src/proxy.ts`.
Raise the number by writing tests, not by adding an exclude.

## Layout

```
src/app/                 routes. (portfolio)/[username]/ is the tenant site and its admin
src/components/          Elements -> Fragments -> Layouts; components never fetch data
src/lib/                 queries-by-user (public reads), admin/ (owner-scoped), routes, rate-limit
supabase/migrations/     schema, in order
supabase/tests/          SQL tests (branch only)
.claude/steering/        authoritative project docs: architecture, decisions (ADRs), current state
.claude/specs/           planned work: requirements -> design -> tasks
```

Two rules the code is organised around: **the URL is an address, never authority** -
every admin query is scoped by the signed-in user and no admin function accepts a
username or id to act on; and **public queries never throw** - they return `[]` or
`null`.

## Deploying

Vercel works out of the box. Set the environment above, apply migrations **before**
deploying code that needs them, and record production changes in
[`src/lib/releases.ts`](src/lib/releases.ts) (the public `/releases` log).
Terms and Privacy are drafts until `LEGAL_REVIEWED` in `src/lib/legal.ts` is set
after real legal review.
