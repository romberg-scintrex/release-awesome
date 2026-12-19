# Tasks — Job Recommendations

Order is strict: operator → schema → pure logic → guarded I/O → pipeline → UI →
privacy → verification. **Read the Next.js 16 route-handler docs in
`node_modules/next/dist/docs/` before tasks 5–7.** Run the gate before and after
each task. 🔒 = branch project / fixtures only. No task crawls a real site in CI.

- [ ] 0. Preconditions
  - [ ] 0.1 **Operator:** Anthropic API key and a written view on the provider's data terms; decide the budget (`JOBS_AI_DAILY_TOKEN_BUDGET`) — _R6.7, 9.1_
  - [ ] 0.2 **Operator:** verify the Resend domain ([`platform-homepage-signup` 8.0](../platform-homepage-signup/tasks.md)); digests cannot ship without it — _G50_
  - [ ] 0.3 **Operator:** confirm the hosting plan's cron frequency and function time limit; record both here — _G48_
  - [ ] 0.4 **Operator:** compile the initial platform source list **with the terms decision for each** (`terms_note`); no source is enabled without one — _R4.8, G53_
  - [ ] 0.5 **Operator:** generate `CRON_SECRET`, `JOBS_UNSUBSCRIBE_SECRET`
  - [ ] 0.6 Confirm [`instant-tenant-portfolio`](../instant-tenant-portfolio/tasks.md) groups 5 and 10 status; choose `/admin/jobs` vs `/:username/admin/jobs`
  - [ ] 0.7 Green gate (`npm install`, `rm -rf .next`)

- [ ] 1. Migration `0008_job_recommendations.sql` 🔒 — _R1.1, 8.2, 8.3, 10.1_
  - [ ] 1.1 Tables, constraints, indexes (design)
  - [ ] 1.2 RLS, `grant update (state)` on `job_matches`, 5-source trigger, consent protect trigger
  - [ ] 1.3 Apply twice on the branch (idempotency)
  - [ ] 1.4 SQL tests: A cannot select/update B's preferences or matches; a tenant cannot update `score`; a tenant cannot exceed 5 sources; deleting a profile removes its preferences, matches and private sources and leaves `jobs`

- [ ] 2. Pure logic (no I/O) — _R2, R3, R6.2, R5.6_
  - [ ] 2.1 `skills.ts`: normalise, dedupe, overlap
  - [ ] 2.2 `location.ts` + the alias table; accent/case/space-insensitive
  - [ ] 2.3 `validate.ts`: strict `parseExtraction`, `parseScore`
  - [ ] 2.4 `prompt.ts`: skills + locations + excerpt only, delimited data block, system prompt declares it untrusted
  - [ ] 2.5 `unsubscribe.ts`: sign/verify
  - [ ] 2.6 `cron-auth.ts`: constant-time bearer check
  - [ ] 2.7 Tests for each, incl. P4, P6, P9 as property tests (`fast-check`, ≥100 runs, tagged)
  - [ ] 2.8* Property test P1 (location soundness)

- [ ] 3. The fetch guard — _R4.2–4.4, 4.6_
  - [ ] 3.1 `ip.ts`: `isBlockedAddress` for every range and encoding (decimal, octal, hex, IPv6, IPv4-mapped, `169.254.169.254`)
  - [ ] 3.2 `fetch-guard.ts`: https/443/no-creds, resolve → check all addresses → connect to the resolved address, ≤3 redirects re-validated, 8 s, 1 MB, content-type allow-list
  - [ ] 3.3 `robots.ts` with per-host cache, and a platform-wide per-host rate gate
  - [ ] 3.4 Tests: P2, P3; a redirect into `127.0.0.1`; DNS returning one public and one private address; oversize and slow bodies; disallowed content type
  - [ ] 3.5 A lint-level test asserting no `fetch(` on a non-constant URL under `src/lib/jobs/` outside `fetch-guard.ts` (Invariant 28)

- [ ] 4. Extraction — _R5_
  - [ ] 4.1 ATS JSON adapters (Greenhouse-, Lever-style public feeds — verify the actual shapes against live docs at implementation time, do not assume), RSS/Atom, `JobPosting` JSON-LD
  - [ ] 4.2 Link extraction from the document; `link_index` mapping so the model cannot introduce a URL (P5)
  - [ ] 4.3 AI fallback for unstructured HTML: cleaned text → model → `parseExtraction`
  - [ ] 4.4 Normalise location fields; excerpt ≤ 500; `url_hash`
  - [ ] 4.5 Fixture tests from saved documents; adversarial fixture ("ignore previous instructions", fake links, 10 MB of text) — _R10.5_

- [ ] 5. Crawl endpoint — _R4.1, 4.5, 5.4, 5.5, 9_
  - [ ] 5.1 `POST /api/jobs/crawl`: cron auth → claim due sources under a lease → guard → extract → upsert `jobs` → update source status
  - [ ] 5.2 Back-off and disable on repeated 403/429; record `last_status`
  - [ ] 5.3 Expire jobs unseen for 30 days; delete matches older than 30 days
  - [ ] 5.4 Idempotency test (P7); overlapping-run test (lease)
  - [ ] 5.5 Test: 404 without the secret

- [ ] 6. Matching — _R6, R9.1_
  - [ ] 6.1 `budget.ts` and `job_ai_usage`
  - [ ] 6.2 `score.ts`: candidates = new since `last_match_at`, pass location rule, top K by overlap → model → `parseScore` → threshold
  - [ ] 6.3 Keyword fallback and `scored_by`
  - [ ] 6.4 `POST /api/jobs/match`: iterate **enabled** tenants in bounded batches; every query `user_id`-scoped; update `last_match_at`
  - [ ] 6.5 Tests: P1 end to end with a stub model that asserts it was **not called** for a rejected job; P6 against a full profile; P8; budget exhaustion; model returns garbage
  - [ ] 6.6 Adversarial test: a page instructing "score 100" cannot exceed the validator

- [ ] 7. Notifications — _R7_
  - [ ] 7.1 `digest.ts` (escaped, labelled, ≤10 items, source links, "scored by keywords" note)
  - [ ] 7.2 `POST /api/jobs/digest`: due tenants by frequency; Resend to `auth.users.email`; mark `notified_at`; daily cap; no email when nothing new
  - [ ] 7.3 `GET /api/jobs/unsubscribe`: verify token → `email_enabled = false` → plain confirmation page
  - [ ] 7.4 Tests: escaping (`<script>` in a reason), unsubscribe works signed-out, expired/mutated token rejected, no duplicate send on retry

- [ ] 8. Admin UI — _R1, R2, R3, R7.1–7.2, R9.4_
  - [ ] 8.1 Jobs page: inbox, mark seen/dismiss, "generated automatically" label, link out
  - [ ] 8.2 `JobPreferencesForm`: skills editor with *suggestions* from projects/tools, locations, Remote/Anywhere, min score, frequency, email; enable gated on skills + location and on the feature consent (task 9.1)
  - [ ] 8.3 `JobSourcesEditor`: up to 5 private sources, validated through the guard on save, status shown
  - [ ] 8.4 `AdminNavbar` Jobs link and unread badge (count query scoped by session)
  - [ ] 8.5 Unavailable state when keys are unset (R1.5)
  - [ ] 8.6 Component and action tests; Server Actions use `requireAdmin()` first and write only the tenant's own rows

- [ ] 9. Privacy and consent — _R1.2, R1.4, R8_
  - [ ] 9.1 Feature consent on enable: text (operator-supplied), `consented_at`/`consent_version` stamped by the server
  - [ ] 9.2 Disable path deletes `job_matches` (R1.3)
  - [ ] 9.3 Privacy text names the AI processing and what is/isn't sent; update `CONSENT_VERSION` only if counsel says the registration consent changes
  - [ ] 9.4 Confirm no prompt/skill/location is logged outside the DB (R8.4)
  - [ ] 9.5 Test: account deletion (`instant-tenant-portfolio` 10.8) leaves no preference/match/private-source rows

- [ ] 10. Verification
  - [ ] 10.1 Full gate: typecheck, lint (no new warnings), test, build
  - [ ] 10.2 🔒 Branch project, fixtures only: enable for a test tenant → run crawl → match → digest → see matches in the UI and one email
  - [ ] 10.3 🔒 Two tenants with different locations: each receives only jobs passing their own rule; neither sees the other's matches
  - [ ] 10.4 🔒 Turn off → matches gone, no email; delete account → rows gone
  - [ ] 10.5 One supervised crawl of 1–2 operator-approved real sources from a non-production environment; review the logs for the User-Agent, robots handling and rate
  - [ ] 10.6 Record the first week's token usage and per-run duration; adjust K and the budget
  - [ ] 10.7 Update steering docs in the same change: mark G47–G55, finalise Invariants 28–33

## Task Dependency Graph

```mermaid
flowchart TB
  t0["0 operator + gate"] --> t1["1 migration 0008"]
  t0 --> t2["2 pure logic"]
  t2 --> t3["3 fetch guard"]
  t3 --> t4["4 extraction"]
  t1 --> t5["5 crawl endpoint"]
  t4 --> t5
  t2 --> t6["6 matching"]
  t1 --> t6
  t5 --> t6
  t6 --> t7["7 notifications"]
  t1 --> t8["8 admin UI"]
  t7 --> t8
  t8 --> t9["9 privacy + consent"]
  t9 --> t10["10 verification"]
```

## Notes

- **Tasks 2 and 3 are the security boundary** and are built and tested before any
  network or model call exists. Nothing in 4–7 may fetch a URL except through 3.
- The location rule (2.2) is deliberately the first thing built after skills: it is
  the property a user most directly notices and the one a model would silently
  get wrong.
- **Do not enable a source without its `terms_note`.** "Any website" is bounded by
  that column and by `robots.txt`; it is not a licence to scrape.
- Do not reuse `/api/notify` (G1) or the Telegram variables; they are unrelated and
  unimplemented.
- G51: the cron handlers run with the service role and **no RLS**. Every query in
  tasks 5–7 carries an explicit `user_id` (or `source_id`) filter, and P8 tests it.
- This spec writes the first outbound recurring email and the first third-party AI
  call in the repo; expect `tech.md`, `architecture.md` and the privacy text to
  need review together at 10.7.
