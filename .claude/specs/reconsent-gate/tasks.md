# Re-consent gate - tasks (branch 0019; requirement 8.7-8.8, ADR-022)

- [x] `lib/consent.ts` `needsConsent` + property test
- [x] `OwnProfile.consentVersion` (read from `profiles.consent_version`)
- [x] `acceptConsent(accepted)` server action, service role, server version, session user only
- [x] `ConsentGate` + admin layout renders it instead of the panel (layout test proves children are not mounted)
- [x] `supabase/tests/0019_reconsent.test.sql`: a tenant cannot stamp; the server can (PGlite)
- [ ] **User:** after deploy, sign in with an existing account and accept; confirm `profiles.consent_version = CONSENT_VERSION` and `consented_at` is set
- [ ] **User:** set `SUPABASE_SERVICE_ROLE_KEY`; replace draft terms before relying on this (`LEGAL_REVIEWED`)

Not done, on purpose: refusing Server Actions while unconsented (UI gate only; see current-state).
