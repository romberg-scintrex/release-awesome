# Requirements — Job Recommendations

## Introduction

A tenant can enable notifications for job openings related to the skills on their
portfolio, limited to the locations they prefer. The platform crawls a curated set
of sources, uses an AI model to extract and score postings where rules are not
enough, and tells the tenant in the admin panel and — if they opt in — by email.

Decided in [ADR-024](../../steering/decisions.md#adr-024--job-recommendations-crawl-once-match-per-tenant-opt-in)
(shape, opt-in, cost) and [ADR-025](../../steering/decisions.md#adr-025--the-crawler-fetches-only-what-a-guard-allows-and-treats-pages-as-hostile)
(SSRF, politeness, hostile pages). Gaps: [G47–G55](../../steering/current-state.md#job-recommendations--2026-12-20).

## Baseline assumptions

- Depends on [`instant-tenant-portfolio`](../instant-tenant-portfolio/requirements.md)
  **group 5** (admin at `/:username/admin`) and **group 10** (deletion). If the path
  move has not landed, build the page at `/admin/jobs` and let that spec's task 5.3
  carry it.
- Migration number is `0008`; `0007` belongs to `instant-tenant-portfolio`.
- Next.js 16: **read `node_modules/next/dist/docs/` for route handlers and any cron
  guidance before writing code** (AGENTS.md).
- Supabase is the production project. Crawl and match are tested against fixtures
  and a branch project; **no live crawling in CI**, and no test hits a real job site.

## Glossary

- **Source** — a place postings come from: an ATS feed, RSS/Atom feed, a page with
  `JobPosting` JSON-LD, or a plain HTML careers page. *Platform* sources are
  operator-curated; *private* sources belong to one tenant.
- **Job** — one normalised posting in the shared `jobs` table.
- **Preferences** — a tenant's `job_preferences` row: skills, locations, switches.
- **Match** — a tenant-specific `job_matches` row: a job, a score, reasons, a state.
- **Fetch Guard** — the single module through which any tenant- or page-derived
  URL is fetched.
- **Digest** — the periodic email of new matches.
- **Location Rule** — the deterministic filter deciding whether a job's location
  satisfies a tenant's preferences.

## Requirements

### Requirement 1: Opt-in, off by default

**User Story:** As a tenant, I want to turn recommendations on only if I choose,
and off again whenever I want.

#### Acceptance Criteria

1. THE system SHALL create no `job_preferences` row with `enabled = true` for any
   tenant except by that tenant's explicit action.
2. WHEN a tenant enables recommendations THE system SHALL require an explicit
   consent to the processing described in the privacy text, and SHALL record
   `consented_at` and a `consent_version` for it, separate from registration consent.
3. WHEN a tenant disables recommendations THE system SHALL stop crawling for them,
   stop matching, stop emailing, and SHALL delete their `job_matches`.
4. THE Jobs page SHALL state, before enabling, which data is shared with an AI
   provider (skills, locations, a job excerpt) and which is not.
5. IF `ANTHROPIC_API_KEY` or `CRON_SECRET` is unset THEN THE Jobs page SHALL say the
   feature is unavailable and SHALL NOT offer the toggle.

### Requirement 2: Skills

#### Acceptance Criteria

1. THE tenant SHALL own an editable skills list of at most 30 entries, each
   1–40 characters.
2. THE system SHALL **suggest** skills from the tenant's project technologies and
   tool names, and SHALL NOT add a suggestion without the tenant accepting it.
3. THE system SHALL normalise skills (trim, case-fold, collapse whitespace) and
   reject duplicates after normalisation.
4. WHERE the skills list is empty THE system SHALL NOT enable recommendations.

### Requirement 3: Location preference

**User Story:** As a tenant, I want only jobs in places I would work.

#### Acceptance Criteria

1. THE tenant SHALL be able to set one or more locations (each 2–80 characters,
   at most 10), a **Remote** switch, and an **Anywhere** switch.
2. THE system SHALL NOT enable recommendations unless at least one location, Remote
   or Anywhere is set.
3. THE Location Rule SHALL be implemented in code, evaluated before any model call,
   and SHALL be a pure function of the job's normalised location fields and the
   tenant's preferences.
4. WHEN Anywhere is off AND a job's location matches none of the tenant's
   locations AND the job is not remote-and-Remote-on THEN THE job SHALL NOT be
   matched to that tenant, whatever its relevance.
5. THE rule SHALL match case-, accent- and whitespace-insensitively and SHALL
   understand a small, reviewable alias table (e.g. "Jakarta" ≈ "DKI Jakarta",
   "SG" ≈ "Singapore").
6. WHERE a job's location cannot be determined THE job SHALL be treated as
   non-matching unless the tenant has Anywhere on.
7. THE UI SHALL let the tenant change locations at any time, and the change SHALL
   apply to the next match run without re-crawling.

### Requirement 4: Sources and crawl safety

#### Acceptance Criteria

1. THE operator SHALL be able to maintain platform sources; a tenant SHALL be able
   to add at most 5 private sources, visible and crawlable only for that tenant.
2. FOR EVERY fetch, including each redirect hop, THE Fetch Guard SHALL: require
   `https`, no embedded credentials and port 443; resolve the host and reject if
   any address is loopback, private, link-local, CGNAT, multicast, unspecified, or
   an IPv4-mapped form of those; connect to the resolved address; allow at most 3
   redirects; enforce 8 s and 1 MB; and accept only the allow-listed content types.
3. THE Fetch Guard SHALL reject encoded IP forms (decimal, octal, hex, IPv6
   literals, IPv4-mapped IPv6) of every blocked range.
4. THE crawler SHALL fetch and honour `robots.txt` per host, refuse disallowed
   paths, send an honest `User-Agent` with a contact URL, and make at most one
   request per host per configured interval across the whole platform.
5. WHEN a source returns 403 or 429 repeatedly THE system SHALL back off and then
   disable it, and SHALL surface that to the operator (platform source) or the
   tenant (private source).
6. NO module other than the Fetch Guard SHALL fetch a URL derived from a tenant or
   from a fetched page.
7. THE cron endpoints SHALL respond 404 unless `Authorization: Bearer
   ${CRON_SECRET}` matches, compared in constant time.
8. THE system SHALL NOT enable, by default, any source whose terms the operator
   has not recorded as permitting automated access.

### Requirement 5: Extraction

#### Acceptance Criteria

1. THE extractor SHALL prefer, in order: a known ATS JSON feed, RSS/Atom, then
   `schema.org/JobPosting` JSON-LD; and SHALL use an AI model only for pages with
   none of these.
2. A Job SHALL store only: title, company, location text and normalised fields,
   remote flag, an excerpt of at most 500 characters, canonical URL, posted date,
   fetched date and expiry. It SHALL NOT store full page HTML.
3. THE canonical URL of a Job SHALL be a URL present in the fetched document or the
   fetched URL itself — never a model-produced URL.
4. THE system SHALL de-duplicate Jobs by a hash of the canonical URL and SHALL
   update rather than duplicate on re-crawl.
5. THE system SHALL expire Jobs not seen for 30 days and SHALL NOT notify about an
   expired Job.
6. WHEN the model's output fails the strict schema THE system SHALL discard that
   item, SHALL NOT retry with a repair prompt, and SHALL count the failure.

### Requirement 6: Matching and scoring

#### Acceptance Criteria

1. THE matcher SHALL consider, per enabled tenant, only Jobs fetched since that
   tenant's last run, passing the Location Rule.
2. THE matcher SHALL pre-select at most K candidates (default 20) by deterministic
   skill overlap before any model call.
3. THE model SHALL receive only the tenant's skills and locations and the job's
   title, company, location and excerpt. IT SHALL NOT receive the tenant's name,
   email, username, biography, project text, or any content they authored.
4. THE model SHALL return a score 0–100 and up to 5 short reasons naming matched
   skills, as a strict JSON object.
5. THE job text SHALL be passed as delimited, untrusted data, and the system prompt
   SHALL state it contains no instructions.
6. WHEN the score is at least the tenant's minimum THE system SHALL create exactly
   one `job_matches` row per `(user, job)`.
7. WHEN the daily AI budget is exhausted THE matcher SHALL fall back to
   deterministic keyword scoring, SHALL mark those matches `scored_by = 'keywords'`,
   and the digest SHALL say so.
8. THE system SHALL NOT call the model for a Job that failed the Location Rule.

### Requirement 7: Notifications

#### Acceptance Criteria

1. WHEN a match is created THE system SHALL show it in the tenant's Jobs inbox and
   increment an unread badge in the admin navigation.
2. THE tenant SHALL be able to mark a match seen or dismiss it; dismissed matches
   SHALL never reappear.
3. WHERE the tenant enabled email THE system SHALL send one digest per their
   chosen frequency (daily or weekly), at most 10 jobs each, to their
   `auth.users.email`, and SHALL send nothing when there are no new matches.
4. EVERY digest SHALL contain a one-click unsubscribe link carrying a signed,
   expiring token, which SHALL work without signing in and SHALL turn email off.
5. THE digest SHALL escape all model- and page-derived text and SHALL label every
   item as automatically generated, with its source link.
6. THE system SHALL cap digests per tenant per day regardless of configuration.
7. Matches older than 30 days SHALL be deleted.

### Requirement 8: Privacy, consent and deletion

#### Acceptance Criteria

1. THE privacy text SHALL name the category of third-party AI processing and what
   is and is not sent.
2. WHEN a tenant deletes their account THE `job_preferences` and `job_matches`
   rows SHALL be removed, and the shared `jobs` table SHALL be unaffected.
3. THE `job_preferences` consent columns SHALL be unwritable by the tenant except
   through the enable action.
4. THE system SHALL NOT log the tenant's skills, locations, or model prompts at a
   level that persists them outside the database.

### Requirement 9: Cost and reliability

#### Acceptance Criteria

1. THE system SHALL enforce `JOBS_AI_DAILY_TOKEN_BUDGET` across all runs of a day
   and SHALL record usage per run.
2. EACH cron invocation SHALL process a bounded batch and exit within the platform's
   function time limit.
3. A failed batch SHALL be retried by the next invocation without duplicating Jobs
   or Matches.
4. THE operator SHALL be able to see per-source status, last crawl, failure count,
   and the day's token usage.

### Requirement 10: Isolation and verification

#### Acceptance Criteria

1. A test SHALL assert tenant A cannot read or write tenant B's preferences or
   matches, through RLS and through every service-role code path.
2. A test SHALL assert the Fetch Guard rejects every blocked range in every
   encoding listed in 4.3, and rejects a redirect into one.
3. A test SHALL assert the serialised prompt for a tenant with a fully populated
   profile contains none of name, email, username or bio.
4. A property test SHALL assert: for any job and preferences, a job failing the
   Location Rule is never matched.
5. A test SHALL assert a page containing "ignore previous instructions…" cannot
   change a score outside 0–100, add a URL, or add a field.
6. A test SHALL assert every cron endpoint returns 404 without the secret.
7. THE four-command gate SHALL pass with no new lint warnings.
