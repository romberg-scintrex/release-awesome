# Design — Job Recommendations

## Overview

Two scheduled stages over three kinds of data. **Crawl** turns sources into shared
`jobs`; **match** turns `jobs` and one tenant's `job_preferences` into that
tenant's `job_matches`; **notify** shows and emails them. The diagram is in
[architecture.md](../../steering/architecture.md#job-recommendation-pipeline) and is
not repeated. The two ADRs carry the reasoning; this document carries the shapes.

## Key design decisions

**D1. Shared `jobs`, per-tenant `job_matches`.** Crawling cost and third-party load
scale with sources, not tenants. *Rejected: a per-tenant crawl* (ADR-024).

**D2. Location is code.** `lib/jobs/location.ts` is a pure function with a small
alias table. *Rejected: asking the model* — untestable, and a wrong "yes" sends a
tenant irrelevant mail.

**D3. Score only the top K by skill overlap.** Overlap is a cheap set intersection;
the model scores 20 candidates, not 2000. *Rejected: score everything* — cost
grows with `jobs × tenants`.

**D4. Fixed, tiny model contract.** Extraction returns an array of
`{title, company, location, remote, excerpt, link_index}`; scoring returns
`{score, reasons[]}`. `link_index` points at a link the extractor already pulled
from the document — the model never writes a URL (ADR-025, R5.3). *Rejected:
free-form output parsed leniently* — the parser becomes the vulnerability.

**D5. No schema library is added for this.** Validators are small hand-written
functions with exhaustive tests. *Rejected: adding `zod` for two shapes* — a new
dependency in a repo already carrying unused ones (`tech.md`). Revisit if the
write-path validation gap in `architecture.md` is closed with one.

**D6. Cron routes, not a queue.** Each handler takes a bounded batch under a
lease (`claimed_at`), so two overlapping invocations cannot process the same
source. *Rejected: Supabase Edge Functions + pg_cron* — a second runtime and
deploy target for a codebase that has exactly one.

**D7. Tenant writes go through Server Actions with column-limited grants**, not
the service role. The service role is for the cron handlers only.

**D8. Unsubscribe is a signed token, not a login.** HMAC over `{userId, purpose,
exp}` with `JOBS_UNSUBSCRIBE_SECRET`, 60-day expiry, constant-time verify.
*Rejected: an authenticated unsubscribe* — mail clients and regulators expect one
click.

**D9. The model is the smallest that does the job**, pinned in one constant and
chosen with the `claude-api` skill's current model list at implementation time,
with prompt caching on the static system prompt. Not hard-coded in this document
because model IDs age faster than design docs.

## Components and Interfaces

```
src/lib/jobs/
  fetch-guard.ts   guardedFetch(url, opts): Promise<GuardedResponse>   — the ONLY fetcher
  ip.ts            isBlockedAddress(addr: string): boolean             — all encodings
  robots.ts        isAllowed(url, ua): Promise<boolean>
  extract.ts       extractJobs(doc: FetchedDoc, source: Source): Promise<ExtractedJob[]>
  location.ts      matchesLocation(job: JobLocation, prefs: LocationPrefs): boolean
  skills.ts        normaliseSkills(raw: string[]): string[]; overlap(a, b): number
  prompt.ts        buildScoringPrompt(prefs: {skills, locations}, job: JobExcerpt): ModelInput
  score.ts         scoreCandidates(...): Promise<ScoredMatch[]>        — budget-aware, keyword fallback
  validate.ts      parseExtraction(x: unknown), parseScore(x: unknown)  — strict, return null on any deviation
  budget.ts        remainingTokens(): Promise<number>; record(n)
  cron-auth.ts     isCronAuthorised(req: Request): boolean
  unsubscribe.ts   signToken(...), verifyToken(...)
  digest.ts        buildDigest(matches): { subject, html, text }

src/app/api/jobs/{crawl,match,digest}/route.ts   POST, cron-only
src/app/api/jobs/unsubscribe/route.ts            GET, signed token
src/app/(portfolio)/[username]/admin/jobs/       page, preferences, sources (Server Actions in action.ts)
src/components/Fragments/JobMatchCard/, JobPreferencesForm/, JobSourcesEditor/
src/components/Layouts/AdminNavbar               + Jobs link and unread badge
```

Types:

```ts
export interface JobPreferences {
  enabled: boolean; skills: string[]; locations: string[];
  remoteOk: boolean; anywhere: boolean;
  minScore: number;                 // 0–100, default 60
  frequency: "daily" | "weekly"; emailEnabled: boolean;
  consentedAt: string | null; consentVersion: string | null;
}
export type MatchState = "new" | "seen" | "dismissed";
export interface JobMatch {
  id: string; score: number; reasons: string[]; state: MatchState;
  scoredBy: "ai" | "keywords";
  job: { title: string; company: string; location: string; remote: boolean;
         excerpt: string; url: string; postedAt: string | null };
}
```

## Data Models — migration `0008_job_recommendations.sql` (idempotent)

```sql
create table if not exists public.job_sources (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references public.profiles(id) on delete cascade,  -- null = platform
  url           text not null check (url ~ '^https://'),
  kind          text not null check (kind in ('ats_json','rss','jsonld','html')),
  label         text not null default '',
  terms_note    text,                         -- operator records the terms decision (R4.8)
  enabled       boolean not null default true,
  fail_count    int not null default 0,
  last_crawled_at timestamptz, claimed_at timestamptz, last_status text,
  created_at    timestamptz not null default now(),
  unique (coalesce(user_id::text,'platform'), url)
);

create table if not exists public.jobs (
  id           uuid primary key default gen_random_uuid(),
  source_id    uuid not null references public.job_sources(id) on delete cascade,
  url_hash     text not null unique,
  url          text not null,
  title        text not null, company text not null default '',
  location_text text not null default '', location_norm text not null default '',
  remote       boolean not null default false,
  excerpt      text not null default '' check (char_length(excerpt) <= 500),
  skills       text[] not null default '{}',
  posted_at    timestamptz, fetched_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists jobs_fetched_idx on public.jobs (fetched_at desc);

create table if not exists public.job_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null default false,
  skills text[] not null default '{}' check (cardinality(skills) <= 30),
  locations text[] not null default '{}' check (cardinality(locations) <= 10),
  remote_ok boolean not null default false, anywhere boolean not null default false,
  min_score smallint not null default 60 check (min_score between 0 and 100),
  frequency text not null default 'weekly' check (frequency in ('daily','weekly')),
  email_enabled boolean not null default false,
  consented_at timestamptz, consent_version text,
  last_match_at timestamptz, last_digest_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.job_matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  job_id  uuid not null references public.jobs(id) on delete cascade,
  score smallint not null check (score between 0 and 100),
  reasons text[] not null default '{}' check (cardinality(reasons) <= 5),
  scored_by text not null default 'ai' check (scored_by in ('ai','keywords')),
  state text not null default 'new' check (state in ('new','seen','dismissed')),
  notified_at timestamptz, created_at timestamptz not null default now(),
  unique (user_id, job_id)
);
create index if not exists job_matches_user_idx on public.job_matches (user_id, state, created_at desc);

create table if not exists public.job_ai_usage (
  day date primary key, tokens bigint not null default 0
);
```

**RLS** (each table `enable row level security`):

| Table | Tenant | Anon | Notes |
|-------|--------|------|-------|
| `job_preferences` | select/insert/update own (`user_id = auth.uid()`) | none | consent columns in a protect trigger like `profiles` (R8.3); enabling goes through a Server Action |
| `job_matches` | select own; **update only `state`** via `grant update (state)` | none | `score`, `reasons` are service-role-written |
| `job_sources` | select/insert/update/delete own (`user_id = auth.uid()`); platform rows (`user_id is null`) select only | none | insert limited to 5 per tenant by a trigger |
| `jobs` | select for `authenticated` | none | public third-party data, no PII; written by service role only |
| `job_ai_usage` | none | none | service role only |

`job_preferences` and `job_matches` cascade from `profiles`, so
[ADR-023](../../steering/decisions.md#adr-023--self-service-permanent-account-deletion)
removes them with the account.

## Correctness Properties

P1. For any job J and preferences P, `matchesLocation(J, P) === false` ⇒ no match
for (P's tenant, J) exists, and no model call was made for it.
P2. For any string, `isBlockedAddress` is true for every encoding of every blocked
range, and false for a sample of public addresses.
P3. For any redirect chain containing a blocked hop, `guardedFetch` rejects.
P4. For any model output (including adversarial strings), `parseScore` returns
either a valid `{score ∈ [0,100], reasons ≤ 5}` or `null`.
P5. For any extraction output, every returned job's URL is a member of the set of
links extracted from the document, or the document URL.
P6. For any full tenant profile, `JSON.stringify(buildScoringPrompt(...))` contains
none of its name, email, username, bio or project text.
P7. Re-running `crawl` or `match` over the same input creates no additional rows.
P8. For any two tenants A ≠ B, every query issued while matching A includes
`user_id = A`.
P9. `verifyToken(signToken(x)) === x` until expiry, and any single-byte mutation
fails.

## Error Handling

- Source fetch fails → increment `fail_count`, record `last_status`, back off; at a
  threshold disable and notify the owner of the source. Never throws out of the
  handler.
- Model error, timeout or invalid output → skip that item, count it; if the rate of
  failures in a run exceeds a threshold, stop calling the model for the run and
  fall back to keywords.
- Budget exhausted → keyword scoring, `scored_by = 'keywords'` (R6.7).
- Resend failure → leave `notified_at` null so the next digest retries; never send
  twice (idempotent on `(user_id, day)`).
- Missing `ANTHROPIC_API_KEY`/`CRON_SECRET` → handlers return 404/503; the page
  shows the unavailable state (R1.5). Nothing else in the app is affected.
- Public-facing behaviour follows ADR-003: no error string from the crawler or the
  model ever reaches a visitor; the admin may show a source's `last_status`.
