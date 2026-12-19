# Architecture

Baseline: branch `development` at `efa8456` for the *as-is* half; the *target* half was rewritten 2026-12-19 for ADR-020/021. Diagrams follow the
[C4 model](https://c4model.com): Context → Container → Component → Code, then
runtime flows and the invariants that hold across all of them.

Rendered as Mermaid flowcharts rather than `C4Context` blocks, because flowchart
support is universal across GitHub, VS Code, and most viewers.

---

## L1 — System Context

Who uses the system and what it depends on.

```mermaid
flowchart TB
  visitor["Site Visitor<br/><i>anonymous</i>"]
  owner["Site Owner / Admin<br/><i>authenticated</i>"]
  crawler["Search Crawler<br/><i>Googlebot</i>"]

  subgraph sys["next-0000 — Portfolio Platform + CMS"]
    app["Next.js 16 application<br/>App Router, React 19"]
  end

  supabase["Supabase<br/><i>Postgres + Auth + Storage</i>"]
  resend["Resend<br/><i>transactional email</i>"]
  turnstile["Cloudflare Turnstile<br/><i>CAPTCHA</i>"]
  vercel["Vercel Analytics<br/><i>page metrics</i>"]
  fonts["Google Fonts<br/><i>Geist, Geist Mono, Outfit</i>"]

  visitor -->|"browses portfolio, submits contact form"| app
  owner -->|"signs in, edits content, uploads media"| app
  crawler -->|"reads HTML, JSON-LD, OG image"| app

  app -->|"anon reads, authenticated writes"| supabase
  app -->|"sends contact email"| resend
  app -->|"verifies captcha token"| turnstile
  app -->|"reports page views"| vercel
  app -->|"loads webfonts at build"| fonts
```

**Notable absences.** No payment provider, no third-party CMS, no queue (the job-recommendation spec introduces cron-driven batches, not a queue), no
cache layer beyond Next.js ISR, no error-reporting service. The Telegram
notification channel is documented in `.env.local.example` but **not wired on
`development`**.

---

## L2 — Containers

The deployable/runtime units and the boundaries between them.

```mermaid
flowchart TB
  browser["Browser<br/><i>React 19 client bundle</i>"]

  subgraph vercelrt["Vercel — Node.js runtime"]
    proxy["Proxy<br/><b>src/proxy.ts</b><br/><i>runs on every non-asset request</i>"]
    rsc["Server Components<br/><i>page.tsx, layout.tsx</i>"]
    actions["Server Actions<br/><i>admin/action.ts, admin/queries.ts</i>"]
    routes["Route Handlers<br/><i>api/contact/route.ts</i>"]
    isr["ISR cache<br/><i>revalidate = 60</i>"]
  end

  subgraph sb["Supabase project"]
    pg["PostgreSQL<br/><i>+ Row Level Security</i>"]
    auth["Auth<br/><i>email/password, JWT in cookies</i>"]
    storage["Storage<br/><i>media bucket</i>"]
  end

  resend["Resend API"]
  turnstile["Turnstile siteverify"]

  browser -->|"HTTPS, every request"| proxy
  proxy -->|"session refreshed, request forwarded"| rsc
  proxy -.->|"302 if /admin and no session"| browser
  rsc --> isr
  isr -->|"HTML + RSC payload"| browser

  browser -->|"POST form data"| actions
  browser -->|"POST JSON"| routes
  browser -->|"direct upload, browser client"| storage

  rsc -->|"anon client, no cookies"| pg
  actions -->|"cookie client, RLS as authenticated"| pg
  proxy -->|"getUser, validates JWT"| auth
  actions --> auth
  routes --> resend
  routes --> turnstile
```

### Why `proxy.ts` and not `middleware.ts`

Next.js 16 **renamed** the convention. `middleware.ts` is deprecated; the file is
`proxy.ts` and the named export is `proxy`. Consequences that bind this codebase:

- The runtime is **`nodejs` and cannot be configured**. The `edge` runtime is not
  supported in `proxy`. Anything needing edge must stay on `middleware`.
- Config flags renamed: `skipMiddlewareUrlNormalize` → `skipProxyUrlNormalize`.

Source: `node_modules/next/dist/docs/01-app/02-guides/upgrading/version-16.md`,
section *`middleware` to `proxy`*.

### The four Supabase client modes

Picking the wrong one is the most common way to break this codebase. There is
exactly one correct client per context:

| Client | Factory | Cookies | RLS role | Use in |
|--------|---------|---------|----------|--------|
| Anon | inline `anon()` in `src/lib/queries.ts:250` | none | `anon` | Public reads. **No cookies is the point** — it keeps pages ISR-cacheable. |
| Server | `createClient()` in `src/lib/supabase/server.ts` | read + write | `authenticated` | Server Components, Server Actions, Route Handlers |
| Browser | `createClient()` in `src/lib/supabase/client.ts` | browser-managed | `authenticated` | Admin client components: login, media upload |
| Proxy | `updateSession()` in `src/lib/supabase/middleware.ts` | read + write on the response | `authenticated` | Session refresh on every request |

Two different functions are both named `createClient`. **Always check which
module an import came from.**

> `src/lib/supabase/middleware.ts` carries the comment *"do not run code between
> `createServerClient` and `getUser()`"*. This is a real constraint from
> `@supabase/ssr`, not stylistic. Inserting work there desynchronises the cookie
> refresh.

---

## L3 — Components inside the Next.js application

```mermaid
flowchart TB
  subgraph routing["Routing layer — src/app/"]
    pub["Public pages<br/>page, about, contact, blog stubs"]
    adm["Admin pages<br/>dashboard, login, testimonials, tools"]
    api["Route handlers<br/>api/contact"]
    meta["Metadata<br/>opengraph-image, not-found"]
  end

  subgraph compose["Composition layer — src/components/"]
    layouts["Layouts/<br/><i>page-level shells</i><br/>SiteFrame, Navbar, Footer,<br/>HeroSection, MarqueeTech, Testimonials"]
    fragments["Fragments/<br/><i>composed sections</i><br/>MaskReveal, HeroMobile, ContactForm,<br/>ScrollyTelling, Timeline, ToolForm"]
    elements["Elements/<br/><i>atoms and primitives</i><br/>Button, Field, Badge, ThemeToggle,<br/>CommandPalette, Reveal, Providers"]
  end

  subgraph data["Data layer — src/lib/"]
    pubq["queries.ts<br/><i>public reads + row mappers</i>"]
    admq["admin/queries.ts<br/><i>'use server' reads + testimonial writes</i>"]
    acts["app/admin/action.ts<br/><i>'use server' tool writes, reorder, signOut</i>"]
    types["types.ts<br/><i>domain types</i>"]
    seed["default.ts<br/><i>seed fallback data</i>"]
  end

  subgraph infra["Infrastructure adapters"]
    sbc["supabase/<br/>client, server, middleware, config"]
    upload["admin/upload.ts<br/><i>Storage upload</i>"]
    notify["notify-client.ts<br/><i>beacons, route missing</i>"]
    utils["utils.ts<br/><i>cn, jsonLdHtml, SITE</i>"]
  end

  subgraph webgl["WebGL subsystem"]
    fluid["fluid-simulation/FluidSimulation.ts<br/><i>Three.js, 409 lines</i>"]
  end

  pub --> layouts
  adm --> layouts
  layouts --> fragments
  fragments --> elements
  layouts --> elements

  pub --> pubq
  adm --> admq
  adm --> acts
  api --> utils

  pubq --> types
  pubq --> seed
  pubq --> sbc
  admq --> pubq
  admq --> sbc
  acts --> sbc
  fragments --> upload
  fragments --> fluid
  elements --> notify
  upload --> sbc
```

### Layer contract

The three-tier component split is a **dependency rule, not a naming scheme**:

```
Layouts  →  Fragments  →  Elements
```

Imports flow downward only. An `Element` importing a `Layout` is a defect. Each
tier is a folder containing `index.tsx`:

| Tier | Owns | Knows about data? |
|------|------|-------------------|
| `Elements/` | One interaction or visual primitive | No. Props only. |
| `Fragments/` | A composed section with internal state | Props only, except `MediaUpload` which calls `uploadFile` |
| `Layouts/` | Page-level arrangement and chrome | Receives server-fetched props; does not fetch |

**Nothing in `src/components/` calls a query function.** Data enters through
`page.tsx` and descends as props. The single exception is `SettingsProvider`,
which distributes already-fetched settings through context.

### Read path vs. write path

They are deliberately asymmetric:

| | Read (public) | Write (admin) |
|---|---|---|
| Entry | `src/lib/queries.ts` | `src/lib/admin/queries.ts`, `src/app/admin/action.ts` |
| Directive | none — plain module | `"use server"` |
| Client | anon, cookieless | cookie-aware server client |
| Auth check | none; RLS filters `published` | `requireAdmin()` → `auth.getUser()` **then** RLS |
| On failure | returns fallback, never throws | returns `{ ok: false, error }` |
| Cache | `React.cache()` + ISR | `revalidatePath()` after mutation |

`admin/queries.ts` imports the **mappers** from `queries.ts` and reuses them. It
does not re-implement row mapping. This is why mappers are exported.

> **Defense in depth, stated in the code.** `requireAdmin()` in
> `src/lib/admin/queries.ts:29` uses `auth.getUser()` — which validates the JWT
> — and never `getSession()`, which is spoofable. Server Actions compile to
> public POST endpoints, so RLS alone is not accepted as the only control.

---

## L4 — Code-level patterns

Four patterns carry most of the codebase. Match them exactly.

### Row mapping

Every table has a snake_case `*Row` interface and a `map*Row()` function
returning the camelCase domain type. Raw rows never leave the data layer.

```typescript
// src/lib/queries.ts
export interface TestimonialRow {
  id: string;
  quote: string;
  name: string;
  role?: string;
  avatar_url?: string | null;
  published?: boolean;
  sort_order?: number;
}

export function mapTestimonialRow(r: TestimonialRow): Testimonial {
  return {
    id: r.id,
    quote: r.quote,
    name: r.name,
    role: r.role ?? "",
    avatarURL: r.avatar_url ?? null,
    published: Boolean(r.published),
    sortOrder: r.sort_order ?? 0,
  };
}
```

Rules, all observable in the existing mappers:

- Optional columns get a **total** default — `?? ""`, `?? null`, `?? 0`,
  `?? []`, `Boolean(...)`. The domain type has no optional fields.
- Naming is inconsistent by precedent and must be preserved per type:
  `avatar_url` → `avatarURL` on `Testimonial`, but `cover_url` → `coverUrl` on
  `Post`. **Copy the existing field name; do not normalise it.**
- `gradient` defaults to `"from-brand-violet via-brand-fuchsia to-brand-rose"`.

### Public query

```typescript
export const getTestimonials = cache(async (): Promise<Testimonial[]> => {
  const fallback = seedTestimonials.filter((t) => t.published);
  if (!isSupabaseConfigured) return fallback;
  try {
    const { data, error } = await anon()
      .from("testimonials")
      .select("*")
      .eq("published", true)
      .order("sort_order", { ascending: true });
    if (error || !data) return fallback;
    return data.map(mapTestimonialRow);
  } catch {
    return fallback;
  }
});
```

Five invariants, in order:

1. Wrapped in `React.cache()` so layout + page + `generateMetadata` in one
   render pass share a single round-trip.
2. Fallback computed **before** the config check, so both exits return the same
   shape.
3. `if (!isSupabaseConfigured) return fallback;` is the first statement.
4. `.eq("published", true)` is applied **in the query**, not after. RLS is the
   second layer, not the only one.
5. `try`/`catch` returning the fallback. **Never throws.**

### Server Action

```typescript
export async function createTestimonial(input: TestimonialInput): Promise<ActionResult> {
  const { supabase, user } = await requireAdmin();
  if (!user) return { ok: false, error: NOT_AUTHORIZED };
  const { error } = await supabase.from("testimonials").insert({ /* snake_case */ });
  if (error) return { ok: false, error: error.message };
  revalidateTestimonials();
  return { ok: true };
}
```

`ActionResult = { ok: boolean; error?: string }`. Auth first, mutate second,
`revalidatePath()` third, return the result — never throw across the boundary.

### WebGL hero

```mermaid
flowchart LR
  hs["HeroSection<br/><i>'use client'</i>"]
  mh["MobileHero<br/><i>md:hidden, no WebGL</i>"]
  dyn["next/dynamic<br/>ssr: false"]
  mr["MaskReveal<br/><i>512 lines</i>"]
  fs["FluidSimulation<br/><i>Three.js class</i>"]
  ov["HeroOverlay<br/><i>name, roles, CTAs</i>"]

  hs --> mh
  hs --> dyn --> mr --> fs
  hs --> ov
```

`HeroSection` is a Client Component, and that is **required**: `ssr: false` is
not supported in Server Components — Next.js errors out. The import must live
inside a Client Component for client code-splitting to work.

Source: `node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md`.

Mobile and desktop are **separate components behind CSS breakpoints**, not one
responsive component. Phones never download the WebGL path.

---

## Runtime flows

### Public page render

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as proxy.ts
  participant L as RootLayout
  participant Pg as page.tsx
  participant Q as queries.ts
  participant DB as Supabase

  B->>P: GET /
  P->>P: isSupabaseConfigured?
  Note over P: not /admin, so no auth gate
  P->>L: forward
  L->>Q: getSettings
  Q->>DB: select site_settings id=1, anon
  DB-->>Q: row or error
  Q-->>L: SiteSettings or defaultSettings
  L->>L: build Person + WebSite JSON-LD
  L->>Pg: render children
  Pg->>Q: getSettings, getTestimonials, getTools in Promise.all
  Note over Q: getSettings is cache-hit, no second round-trip
  Q-->>Pg: data or fallbacks
  Pg-->>B: HTML + RSC payload, ISR 60s
```

The `React.cache()` wrapper is what makes `getSettings()` free on the second
call. Calling it in both layout and page is intentional, not duplication.

### Admin sign-in

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as proxy.ts
  participant A as Supabase Auth
  participant LP as admin/login/page.tsx

  B->>P: GET /admin/testimonials
  P->>A: getUser, validates JWT from cookies
  A-->>P: null
  P-->>B: 302 /admin/login?redirect=/admin/testimonials
  B->>LP: GET login
  B->>A: signInWithPassword, browser client
  A-->>B: session cookies set
  Note over LP: follows redirect param only if it starts with "/" and not "//"
  B->>P: GET /admin/testimonials
  P->>A: getUser
  A-->>P: user
  P-->>B: page renders
```

Two guards, both in `src/lib/supabase/middleware.ts`: unauthenticated `/admin`
→ login with a `redirect` param; authenticated `/admin/login` → `/admin`. The
open-redirect check on the `redirect` param lives in the login page.

### Admin mutation

```mermaid
sequenceDiagram
  participant C as Client Component
  participant SA as Server Action
  participant RA as requireAdmin
  participant DB as Supabase
  participant N as Next cache

  C->>SA: createTestimonial input
  SA->>RA: requireAdmin
  RA->>DB: auth.getUser
  DB-->>RA: user or null
  alt no user
    RA-->>C: ok false, NOT_AUTHORIZED
  else authenticated
    SA->>DB: insert, cookie client so RLS applies
    DB-->>SA: error or success
    SA->>N: revalidatePath / and /admin/testimonials
    SA-->>C: ok true
  end
```

### Contact submission

```mermaid
sequenceDiagram
  participant F as ContactForm
  participant H as useContactForm
  participant R as api/contact
  participant T as Turnstile
  participant E as Resend

  F->>H: submit
  H->>R: POST JSON incl. honeypot + token
  R->>R: 1 honeypot filled? return ok true, drop
  R->>R: 2 per-IP rate limit, 5 per 10 min
  R->>R: 3 re-validate every field
  R->>T: 4 siteverify secret + token + remoteip
  T-->>R: success true or false
  R->>E: 5 send, HTML-escaped, replyTo sender
  E-->>R: sent or error
  R-->>H: ok boolean + status
```

### Media upload

```mermaid
sequenceDiagram
  participant MU as MediaUpload
  participant U as uploadFile
  participant S as Supabase Storage

  MU->>U: file, folder
  U->>U: path = folder/uuid.ext
  U->>S: upload, browser client, upsert false
  S-->>U: error or success
  U->>S: getPublicUrl
  S-->>U: publicUrl
  U-->>MU: publicUrl, or throws
```

`uploadFile` is the **one function in the data path that throws** rather than
returning a result object. Callers must wrap it. Note the second parameter is a
**folder**, chosen by the caller — on branch `0010` it is a `userId` and the
storage RLS enforces the prefix. On `development` there is no such constraint.

---

## Trust boundaries

```mermaid
flowchart TB
  subgraph untrusted["Untrusted — attacker controlled"]
    vi["Visitor input: form fields, URLs, headers"]
    ai["Admin-authored content: titles, descriptions, Markdown"]
  end

  subgraph edge["Boundary controls"]
    csp["CSP + security headers<br/><b>next.config.ts</b>"]
    pxy["Session guard<br/><b>src/proxy.ts</b>"]
    val["Server-side validation<br/><b>api/contact/route.ts</b>"]
    esc["Output escaping<br/><b>escapeHtml, jsonLdHtml</b>"]
    ra["requireAdmin<br/><b>admin/queries.ts</b>"]
  end

  subgraph trusted["Trusted — post-validation"]
    db["Postgres + RLS"]
    st["Storage"]
  end

  vi --> csp --> pxy --> val --> db
  ai --> esc
  vi --> ra --> db
  ra --> st
```

| Control | Where | Protects against |
|---------|-------|------------------|
| CSP, enforcing | `next.config.ts` | XSS, injected script origins |
| HSTS, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` | `next.config.ts` | Downgrade, clickjacking, MIME sniffing, referrer leakage |
| `poweredByHeader: false` | `next.config.ts` | Fingerprinting |
| Session guard | `src/proxy.ts` → `updateSession` | Unauthenticated `/admin` access |
| Open-redirect check | `src/app/admin/login/page.tsx` | Redirect to attacker host after login |
| `requireAdmin()` | `src/lib/admin/queries.ts` | Server Actions invoked as raw POST endpoints |
| RLS | Supabase | Anything that bypasses the app layer |
| `escapeHtml()` | `src/app/api/contact/route.ts` | HTML injection into the notification email |
| `jsonLdHtml()` | `src/lib/utils.ts` | `</script>` breakout from admin-authored JSON-LD |
| Honeypot + rate limit + Turnstile | `src/app/api/contact/route.ts` | Spam, automated abuse |

**The service-role key has four legitimate consumers**: contact delivery
(`auth.users.email`), the username `taken` check, `deleteOwnAccount`, and the
job-recommendation cron handlers (which have no user session).
It never reaches a client component.

**`NEXT_PUBLIC_*` is a public boundary.** Those values are inlined into the
client bundle at build time. `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, and
`TURNSTILE_SECRET_KEY` must never carry that prefix.

---

## Caching and revalidation

| Surface | Strategy | Declared in |
|---------|----------|-------------|
| `/`, `/about` | ISR, `revalidate = 60` | the page module |
| `/contact` | static by default | — |
| `/admin`, `/admin/tools/[id]` | `dynamic = "force-dynamic"` | the page module |
| `/admin/testimonials` | **nothing declared** — may serve stale after a mutation | see [G10](./current-state.md#g1--apinotify-does-not-exist) |
| Within one render pass | `React.cache()` on every public query | `src/lib/queries.ts` |
| After a mutation | `revalidatePath()` | `src/lib/admin/queries.ts`, `src/app/admin/action.ts` |

### Next.js 16 caching changes that apply here

- **`revalidateTag` now requires a second argument** naming a `cacheLife`
  profile: `revalidateTag("posts", "max")`. The one-argument form is a
  TypeScript error. This codebase uses `revalidatePath` only and is unaffected —
  but any new tag-based invalidation must pass the profile.
- **`updateTag`** is the Server-Action-only API with read-your-writes semantics:
  it expires and refreshes within the same request. Prefer it over
  `revalidateTag` for admin mutations where the editor must immediately see
  their own change.
- **`cacheLife` / `cacheTag` are stable** — drop any `unstable_` prefix.
- **PPR**: `experimental.ppr` and the `experimental_ppr` segment config are
  removed. The Next.js 16 equivalent is `cacheComponents: true`, which behaves
  differently. Do not enable it casually.

---

## Styling architecture

Three layers, in increasing specificity:

1. **CSS custom properties** in `src/app/globals.css` — `--bg`, `--fg`,
   `--muted`, `--border`, `--card`, `--accent`. Swap automatically under `.dark`.
   Consumed as `bg-[rgb(var(--bg))]`.
2. **Tailwind theme tokens** in `tailwind.config.ts` — the `ink-*` neutral scale,
   `accent-*`, `brand-*`, fluid type (`text-fluid-hero` … `text-fluid-h3`),
   eight keyframe animations.
3. **Utility classes** in `globals.css` — `.glass`, `.text-gradient*`, `.noise`,
   `.grid-bg`, `.role-roll`, `.marquee-track`, `.btn-sheen`, `.page-enter`.

Rules:

- **Surfaces use the CSS variables**, not hardcoded `ink-*`, so dark mode is one
  switch. Dark mode is class-based via `next-themes`.
- **Conditional classes always go through `cn()`** from `src/lib/utils.ts`
  (`twMerge(clsx(...))`), so later classes win instead of colliding.
- **Every animation needs a `prefers-reduced-motion` branch.** `SiteFrame`
  additionally wraps the tree in `<MotionConfig reducedMotion="user">`, which
  makes Framer Motion honour the OS setting globally.

### Known Next.js 16 styling trap

Next.js 16 **no longer overrides `scroll-behavior` during navigation** by
default. The root `<html>` carries `data-scroll-behavior="smooth"` to opt back
into the old behaviour. **Do not remove that attribute** — Lenis smooth scroll
plus CSS smooth scrolling would otherwise fight during route transitions.

---

## Architectural invariants

Violating any of these is a defect, not a style disagreement.

| # | Invariant | Enforced by |
|---|-----------|-------------|
| 1 | A public query never throws and never surfaces a DB error | `try`/`catch` + typed fallback in every `src/lib/queries.ts` export |
| 2 | A public query returns its fallback when Supabase is unconfigured | `if (!isSupabaseConfigured)` as the first statement |
| 3 | Raw DB rows never reach a component | `*Row` + `map*Row()` pairs |
| 4 | Components never fetch data | all fetching in `page.tsx` / Server Actions |
| 5 | Public reads use the cookieless anon client | `anon()` is private to the query modules |
| 6 | Every admin write authenticates before touching the DB | `requireAdmin()` as the first call |
| 7 | Server Actions return `ActionResult`, never throw | return-type signature |
| 8 | `Elements` → `Fragments` → `Layouts` imports flow one way | convention; see [structure.md](./structure.md) |
| 9 | Secrets never carry the `NEXT_PUBLIC_` prefix | review |
| 10 | Structured data is serialized with `jsonLdHtml()` | review |
| 11 | `"use client"` only for hooks, browser APIs, or event handlers | review |
| 12 | Every animation has a reduced-motion branch | review |

---

## Where this architecture is under strain

Honest assessment, for whoever extends it next.

1. **`site_settings` is a singleton with 20+ columns**, and `SettingsInput`
   duplicates its shape a third time (after the table and `SiteSettings`). Every
   new setting is a three-file change. `0010` replaces it with `profiles` —
   which is the right direction but multiplies the same shape again.
2. **`src/lib/queries.ts` is 416 lines mixing three concerns**: row interfaces,
   mappers, and query functions for six tables. Splitting per entity would make
   ownership obvious.
3. **Reorder logic is generic over a string union** —
   `ReorderKind = "projects" | "posts" | "tools"` in `src/app/admin/action.ts` —
   while CRUD is hand-written per entity. The abstraction is half-applied.
4. **`MaskReveal` is 512 lines and `FluidSimulation` 409**, excluded from
   coverage, and the single most expensive thing on the critical path. The
   incoming `@react-three/fiber` work in
   [`specs/landing-3d-experience`](../specs/landing-3d-experience/design.md)
   either replaces this subsystem or runs alongside it — **decide explicitly**,
   because shipping both means two WebGL renderers in one bundle.
5. **The write path has no validation layer.** `TestimonialInput` is a TypeScript
   interface, which is erased at runtime; Server Actions accept whatever the
   POST body contains. Public input is validated by hand in
   `api/contact/route.ts`; admin input is not validated at all. A schema
   validator at the Server Action boundary is the obvious missing piece.

---

# Target architecture — multi-tenant platform

Everything above describes branch `development` as it runs today. This section
describes what the product must become — see [product.md](./product.md). Treat
it as the destination, not a description of running code.

## L1 — System context, multi-tenant

```mermaid
flowchart TB
  prospect["Prospective user<br/><i>anonymous</i>"]
  tenant["Registered tenant<br/><i>authenticated, many</i>"]
  reader["Portfolio visitor<br/><i>anonymous</i>"]
  operator["Operator<br/><i>takes down abuse</i>"]

  subgraph sys["next-0000 — Portfolio Platform"]
    plat["Platform surface<br/><i>homepage, register, login</i>"]
    cms["Tenant CMS<br/><i>/:username/admin, per-user</i>"]
    folio["Tenant portfolios<br/><i>/:username</i>"]
  end

  supabase["Supabase<br/><i>Postgres + Auth + Storage</i>"]
  dash["Supabase Dashboard<br/><i>takedown of abuse</i>"]
  resend["Resend"]
  turnstile["Cloudflare Turnstile"]

  prospect -->|"registers"| plat
  tenant -->|"registers, lands in own /:username/admin, edits own content"| cms
  reader -->|"reads a portfolio, sends a message"| folio
  operator -->|"suspends abusive profiles"| dash --> supabase

  plat --> supabase
  cms --> supabase
  folio --> supabase
  plat --> turnstile
  folio -->|"contact form, to the TENANT's address"| resend
```

The operator acts **outside the application**, in the Supabase dashboard, and only
to remove abuse — there is no signup approval
([ADR-020](./decisions.md#adr-020--open-registration-instant-publication-no-review),
[ADR-017](./decisions.md#adr-017--all-users-are-equal-tenants-no-platform-admin-role)).

## L2 — Routing topology

```mermaid
flowchart TB
  req["Request"]
  proxy["src/proxy.ts<br/><i>session refresh + /admin guard</i>"]

  subgraph static["Static segments — resolved FIRST"]
    root["/<br/><i>platform homepage</i>"]
    reg["/register"]
    login["/login"]
    adm["/admin<br/><i>entry: redirects to /:username/admin</i>"]
    api["/api/*"]
  end

  subgraph dynamic["Dynamic segment — resolved SECOND"]
    grp["(portfolio)/[username]/*<br/><i>portfolio</i>"]
    tadm["(portfolio)/[username]/admin/*<br/><i>CMS, session must own :username</i>"]
  end

  resolve["getProfileByUsername"]
  gate{"profile exists<br/>and not suspended?"}
  live["render portfolio"]
  nf["notFound"]

  req --> proxy --> static
  proxy --> dynamic --> resolve --> gate
  gate -->|"yes"| live
  gate -->|"no row, or suspended"| nf
```

**This precedence is the source of [G14](./current-state.md#g1--apinotify-does-not-exist).**
Static wins, so any username equal to a static segment yields a tenant whose
portfolio can never be served. Reservation must be enforced at signup, in the
database, because the router will never report the conflict.

### Reserved segments

Derived from the routing table, not invented. Every static root path plus the
words a platform is likely to claim later:

```
admin  api  register  login  _next  favicon.ico
opengraph-image  robots.txt  sitemap.xml
about  contact  blog  tools  settings  dashboard
pricing  terms  privacy  docs  help  support
new  edit  static  assets  public  www  mail
```

Enforce in `handle_new_user()` **and** in the registration form, so the user
gets an error instead of a silent rename.

## Tenant resolution

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as proxy.ts
  participant L as [username]/layout.tsx
  participant Q as queries-by-user.ts
  participant DB as Supabase

  B->>P: GET /dimasyudhana/blog
  Note over P: not /admin, no auth gate
  P->>L: forward
  L->>Q: getProfileByUsername "dimasyudhana"
  Q->>DB: select profiles where username = $1, anon client
  DB-->>Q: row or null
  alt no row, or status = suspended
    Q-->>L: null
    L-->>B: notFound, no title, no OG, no canonical
  else live
    Q-->>L: Profile
    L->>Q: getBlogsByUsername
    Q->>DB: select blogs where user_id = $1 and published = true
    DB-->>Q: rows
    Q-->>L: BlogPost[]
    L-->>B: HTML, tenant-specific metadata, ISR 60
  end
```

`getProfileByUsername` is wrapped in `React.cache()`, so the layout, the page,
and `generateMetadata` share one lookup. The status check it performs is
`approved`-only today and, after `0007`, means *not suspended* — see
[ADR-020](./decisions.md#adr-020--open-registration-instant-publication-no-review).

**The profile this lookup returns is the single source for the page's chrome.**
The navbar, footer, command palette and hero must receive it, not read the
root's `getSettings()` — see [Chrome must be tenant-scoped](#chrome-must-be-tenant-scoped).

## Registration

```mermaid
sequenceDiagram
  participant V as Visitor
  participant R as /api/register
  participant T as Turnstile
  participant A as Supabase Auth
  participant TR as handle_new_user
  participant AD as /:username/admin

  V->>R: username, email, password, consent=true, version
  R->>R: honeypot, rate limit, consent present, format + reserved + taken
  R->>T: verify token
  T-->>R: ok
  R->>A: signUp with raw_user_meta_data { username, consent, consent_version }
  A->>TR: trigger on insert into auth.users
  TR->>TR: REQUIRE consent, sanitise, lowercase, reject reserved, resolve collisions
  TR->>TR: insert profiles row, status = approved, consented_at = now()
  A-->>R: user + session  (requires Confirm email OFF)
  R-->>V: ok, username
  V->>AD: router.push /{username}/admin
  Note over V,AD: portfolio is already live at /{username}
```

The trigger is the **authoritative** validator; the form's check exists only to
give a fast, readable error. A trigger that rejects must surface a usable
message, because `signUp` will fail with whatever the trigger raises.

**The response carries the username** so the client can navigate to
`/{username}/admin` without a second round trip. The username the server stored
is authoritative (the trigger may have sanitised it), so the client must use the
one the server returns, not the one it typed.

**The route is not the only door.** The anon key is public, so a client can call
`auth.signUp` directly and skip the honeypot, rate limit, Turnstile and consent
checkbox ([G38](./current-state.md#consent-privacy-and-deletion--2026-12-20)). The
trigger therefore rejects any signup whose metadata lacks `consent = true` and a
version (`CONSENT_REQUIRED`), exactly as it rejects a reserved username. Enabling
Supabase's own CAPTCHA protection closes the rest of that door.

If Supabase returns a user but **no session**, email confirmation is on and the
flow cannot satisfy ADR-020. The route's `confirmEmail: true` branch is an
operator-misconfiguration signal, not a feature.

## Tenant isolation

```mermaid
flowchart TB
  subgraph untrusted["Untrusted"]
    vis["Visitor input"]
    ta["Tenant-authored content<br/><i>titles, Markdown, URLs</i>"]
    tb["Tenant B, authenticated"]
  end

  subgraph controls["Isolation controls"]
    rls["RLS: user_id = auth.uid"]
    ra["requireAdmin"]
    sp["Storage prefix {auth.uid}/"]
    uq["username scoping on every public read"]
    esc["jsonLdHtml + escapeHtml"]
    meta["per-page generateMetadata"]
  end

  subgraph a["Tenant A data"]
    rowsA["projects, testimonials, blogs, about_scenes"]
    filesA["media/{A}/"]
  end

  tb -->|"attempts cross-tenant write"| rls -->|"blocked"| rowsA
  tb -->|"attempts cross-tenant upload"| sp -->|"blocked"| filesA
  vis --> uq --> rowsA
  ta --> esc
  vis --> ra
  meta --> rowsA
```

| Risk | Control | Where |
|------|---------|-------|
| Tenant B reads A's drafts | public reads filter `published = true` **and** scope by `user_id`; RLS enforces both | `queries-by-user.ts` + migration |
| Tenant B writes A's rows | RLS `user_id = auth.uid()`, plus `requireAdmin()` | migration + `admin/queries.ts` |
| Tenant B overwrites A's media | storage RLS restricts writes to `{auth.uid()}/` | storage policy |
| A's metadata leaks onto B's page | every tenant page builds its own title, OG, canonical | per-page `generateMetadata` |
| Tenant content breaks out of JSON-LD | `jsonLdHtml()` escapes `<` | `src/lib/utils.ts` |
| A's visitor mail reaches the operator | tenant's verified `auth.users.email` | ✅ closed — G11 |
| Tenant B opens `/A/admin` | proxy needs a session; admin layout compares path to session and redirects B to `/B/admin`; **data layer ignores the URL** | **not yet** — [ADR-021](./decisions.md#adr-021--the-admin-panel-lives-under-the-tenants-own-path) |
| A's name, email or photo shown on B's page | chrome and metadata read the route's `Profile`, with no owner fallback | **not yet** — G24–G27 |

**Isolation is a property of the query layer, not of the UI.** A tenant page
that fetches without a `user_id` scope is a leak even if it renders correctly,
because RLS for an `anon` client only filters `published` — it has no
`auth.uid()` to compare against.

## Chrome must be tenant-scoped

**The current structure cannot satisfy this, and that is the defect behind
[G24](./current-state.md#direction-change--2026-12-19-self-service-instant-per-username).**

```mermaid
flowchart TB
  root["app/layout.tsx<br/>getSettings() = OWNER's site_settings"]
  sf["SiteFrame<br/><i>Navbar, Footer, CommandPalette</i><br/>useProfile() -> undefined"]
  ul["[username]/layout.tsx<br/>getProfileByUsername()"]
  pp["ProfileProvider"]
  pg["page + hero"]

  root --> sf --> ul --> pp --> pg
```

`SiteFrame` sits **above** `ProfileProvider`, so the chrome it renders can never
see the tenant. React context flows down, not up. Every `profile?.x ?? settings.x`
fallback in `Footer`, `CommandPalette` and the hero then resolves to the owner.

Two structurally sound fixes; the spec picks the first:

1. **Move the chrome into the tenant layout.** The root layout renders only
   `ThemeProvider` and platform-agnostic wrappers; `SiteFrame`'s navbar/footer
   move to `[username]/layout.tsx`, where the profile is in scope and can be
   passed as a **prop**. Platform pages get their own small chrome. `SettingsProvider`
   and the root `getSettings()` call are deleted. This is also what ADR-015
   implies: the root belongs to the platform, not to a person's `site_settings`.
2. **Keep `SiteFrame` at the root and hoist the lookup.** Resolve the username
   from the pathname in a Server Component above it. More moving parts, and the
   root layout would then perform a tenant lookup for every request, including
   platform pages.

Whichever is chosen, the rule is: **a component that renders on a tenant route
takes the tenant's `Profile` as a prop and has no fallback to `SiteSettings`.**
Empty profile fields render as empty states or are omitted. `TEXT_LINE1`,
`TEXT_LINE2`, `ROLES`, `defaultSlides` and the `/images/p2.avif` / `p3.webp`
fallbacks are removed from the tenant path.

## The admin path

```mermaid
sequenceDiagram
  participant B as Browser (Bob)
  participant P as proxy.ts
  participant L as [username]/admin/layout.tsx
  participant DB as Supabase

  B->>P: GET /alice/admin/projects
  P->>P: no session? -> 302 /login?redirect=...
  P->>L: forward (session present)
  L->>DB: getUser(), own profile
  DB-->>L: Bob, username = bob
  alt path username != own username
    L-->>B: 302 /bob/admin/projects
  else path username unknown
    L-->>B: notFound
  else match
    L-->>B: render Bob's panel
  end
  Note over L,DB: every query in the panel is scoped by auth.getUser().id and RLS,<br/>never by the URL - so the redirect above is UX, not the boundary
```

`/admin` and `/login` stay as entry points. After sign-in, `safeInternalPath`'s
fallback becomes `/{own-username}/admin` instead of the literal `/admin`.

## Account deletion

```mermaid
sequenceDiagram
  participant U as Signed-in tenant
  participant D as Delete dialog (client)
  participant SA as deleteOwnAccount (Server Action)
  participant S as Supabase Storage
  participant A as Supabase Auth (service role)
  participant DB as Postgres

  U->>D: types own username + password
  D->>SA: { confirmUsername, password }  — no account id
  SA->>SA: getUser() → uid; profile.username === confirmUsername ?
  SA->>A: re-auth: signInWithPassword on a throwaway client
  SA->>S: list + remove media/{uid}/**  (storage is NOT cascaded)
  SA->>A: admin.deleteUser(uid)
  A->>DB: cascade auth.users → profiles → projects, testimonials, about_scenes, blogs, tools
  SA->>SA: signOut, revalidate /{username} and /
  SA-->>U: redirect /  (confirmation notice)
```

The action's only input about *who* is the session. The typed username is checked
against the session user's profile, never used to find a target. Order is
storage → auth user so a failure leaves a retryable account rather than an
ownerless public file. See
[ADR-023](./decisions.md#adr-023--self-service-permanent-account-deletion).

## Job recommendation pipeline

```mermaid
flowchart TB
  cron["Vercel Cron<br/><i>Bearer CRON_SECRET</i>"]

  subgraph crawl["/api/jobs/crawl — bounded batch"]
    due["pick due sources<br/><i>platform + tenant-private</i>"]
    guard["fetch guard<br/><i>https, DNS check, no private IPs,<br/>robots.txt, size/time caps</i>"]
    ext["extract<br/>1 ATS JSON / RSS / JobPosting JSON-LD<br/>2 else AI extraction"]
    jobs[("jobs<br/><i>shared, public data</i>")]
  end

  subgraph match["/api/jobs/match — per tenant"]
    pref[("job_preferences<br/><i>enabled only</i>")]
    loc["RULE: location filter<br/><i>deterministic</i>"]
    ov["RULE: skill overlap, top K"]
    ai["AI score + reasons<br/><i>skills + job excerpt ONLY</i>"]
    jm[("job_matches<br/><i>per tenant, RLS</i>")]
  end

  subgraph out["notify"]
    inapp["admin inbox + badge"]
    dig["/api/jobs/digest → Resend<br/><i>to auth.users.email, opt-in</i>"]
    unsub["/api/jobs/unsubscribe<br/><i>signed token, no login</i>"]
  end

  cron --> due --> guard --> ext --> jobs
  cron --> pref --> loc --> ov --> ai --> jm
  jobs --> loc
  jm --> inapp
  jm --> dig --> unsub
```

**Invariants of this flow**

- The fetch guard is the **only** code that fetches a URL derived from a tenant or
  a page (ADR-025). It re-validates on every redirect and connects to the resolved
  address.
- The matcher and the crawler run with the **service-role key and no session**, so
  RLS does not protect them: every query is explicitly scoped by `user_id`, and the
  scoping is tested.
- The location filter is applied **before** any model call. A job that fails it
  costs nothing and cannot be matched.
- The model receives skills, locations and an excerpt; not a name, email, bio or
  username. A test asserts the serialised prompt contains none of those for a
  tenant whose profile is full of them.
- A job's URL is never model output.
- `jobs` is shared platform data (no `user_id`); `job_preferences` and
  `job_matches` are tenant data and cascade from `profiles`, so account deletion
  ([ADR-023](./decisions.md#adr-023--self-service-permanent-account-deletion))
  removes them.
- Each cron handler does a bounded amount of work and exits; a timeout loses one
  batch, never the run, and the work is idempotent (`url_hash` and
  `(user_id, job_id)` are unique).

**Cost envelope.** A daily token budget (`JOBS_AI_DAILY_TOKEN_BUDGET`); when
exhausted, scoring falls back to keyword overlap and the digest says so.

## What must change from today

Status as of 2026-11-01. "Done" means the code is written and the gate is
green, **not** that it has run against a database — see
[G17](./current-state.md#g1--apinotify-does-not-exist).

| Area | Was | Target | Status |
|------|-----|--------|--------|
| `/` | Owner's portfolio | Platform homepage | ✅ done; 3D hero still pending |
| `/login` | `/admin/login` | `/login` | ✅ done, with a permanent redirect from the old path |
| Admin address | `/admin` | `/:username/admin` | ❌ ADR-021, G30–G31 |
| Consent | none | required at signup, DB-enforced, recorded, re-prompted on version change | ❌ ADR-022, G38–G41 |
| Contact the administrator | none (route deleted) | `/contact` → `CONTACT_TO_EMAIL` | ❌ G40 |
| Delete account | none | self-service, own account, storage + auth user | ❌ ADR-023, G42 |
| Job recommendations | none | opt-in, shared crawl, per-tenant match, in-app + email | ❌ ADR-024/025, G47–G55 |
| Chrome and hero source | owner's `site_settings` via root layout | the route's `Profile`, as a prop | ❌ G24–G26 |
| `/register` | — | Open form with Turnstile, ends signed in at the tenant's admin | ⚠️ form done; ends at `/admin`, needs confirm-email off |
| `/:username/*` | — | Tenant portfolio | ✅ merged from `0010` |
| Identity source | `site_settings` singleton | `profiles` row per tenant | ✅ merged |
| Admin scope | one global site | the signed-in tenant's rows only | ✅ merged |
| Contact recipient | one env var | the tenant's **verified `auth.users.email`** | ✅ done |
| Nav authorization | Casbin | fixed list | ✅ removed (ADR-018) |
| Root metadata | one person's name, JSON-LD, keywords | product name, `WebSite` schema | ✅ done; the name is a placeholder |
| Approval gating | — | **none**; `status` is a takedown switch only | ❌ built and applied; remove via `0007` — ADR-020, G34 |
| `/about`, `/contact`, `/blog` | Owner's pages | **Deleted** (ADR-015) | ✅ commit `956834b` |
| Seed data | 607 lines of one portfolio | platform homepage copy only | ❌ still in question |

## Invariants added by multi-tenancy

Extending the [list above](#architectural-invariants):

| # | Invariant | Enforced by |
|---|-----------|-------------|
| 13 | Every public tenant read is scoped by `username` → `user_id` | `queries-by-user.ts` |
| 14 | Every tenant write is scoped by `user_id = auth.uid()` | RLS + `requireAdmin()` |
| 15 | No tenant page shares metadata with another tenant | per-page `generateMetadata` |
| 16 | A username can never equal a static route segment | `handle_new_user()` + the registration form |
| 17 | Usernames are lowercase and URL-safe | `handle_new_user()` sanitisation |
| 18 | A *suspended* tenant's portfolio returns `notFound()`; every other registered tenant's is live at once | `profiles.status` check in `getProfileByUsername` — ~~approval gate~~ superseded by ADR-020 |
| 19 | Uploads land only under `{auth.uid()}/` | storage RLS |
| 20 | A tenant's contact form delivers to that tenant | ✅ `resolveRecipient()` in `api/contact/route.ts`, reading `auth.users.email` |
| 21 | A tenant route never renders a value from the platform owner (`site_settings`, `SITE`, `TEXT_LINE*`, `ROLES`, `default.ts`, `/images/p2,p3`) | no `SettingsProvider`/`getSettings` import under `(portfolio)`; a test greps for it |
| 22 | `/:username/admin/*` is reachable only by that user; mismatch redirects to the caller's own panel | admin layout compares path to `auth.getUser()`; test with two users |
| 23 | An admin read or write derives its scope from the session, **never from a URL segment** | `ownerId()`/`requireAdmin()`; ADR-021 |
| 24 | A username is immutable after registration | no username field in `SettingsInput`; no update path |
| 25 | No account is created without recorded consent, **even by a direct `signUp` call** | `handle_new_user()` raises `CONSENT_REQUIRED`; protected `consented_at` / `consent_version` |
| 26 | Deleting an account removes its storage objects as well as its rows | `deleteOwnAccount` purges `media/{uid}/` before `deleteUser`; test lists the prefix afterwards |
| 27 | An account-deletion request can only ever target the session user | the action has no account-id parameter; typed username compared to the session's own profile |
| 28 | The crawler fetches a URL only through the fetch guard; no other module fetches a tenant- or page-derived URL | `lib/jobs/fetch-guard.ts`; a test greps for `fetch(` elsewhere under `lib/jobs/` |
| 29 | A job is matched to a tenant only if it passes that tenant's location rule, evaluated in code before any model call | `lib/jobs/location.ts`; property test |
| 30 | The AI prompt contains a tenant's skills and locations only — never name, email, username, bio or authored content | `lib/jobs/prompt.ts`; test on a full profile |
| 31 | A tenant never reads or writes another tenant's `job_preferences` or `job_matches` | RLS + `user_id` scoping in service-role code |
| 32 | A job URL is never taken from model output | extractor returns links found in the fetched document; validator rejects others |
| 33 | Cron endpoints respond 404 without the bearer secret | constant-time compare in `lib/jobs/cron-auth.ts` |

