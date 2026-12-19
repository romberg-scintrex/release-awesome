/**
 * Legal-page metadata.
 *
 * The text of /terms and /privacy is a DRAFT supplied by the engineering side,
 * not reviewed legal advice. Nothing in this repository asserts that the
 * platform complies with any particular law. `LEGAL_REVIEWED` stays false until
 * the operator has had the text reviewed and replaced it; while false, both
 * pages show a visible draft notice.
 *
 * `CONSENT_VERSION` is what registration records next to `consented_at`
 * (`profiles.consent_version`). It MUST be `YYYY-MM-DD`: `handle_new_user()` in
 * migration 0009 rejects any other shape. Bump it whenever the text changes in
 * substance, so a later re-consent can tell whose consent predates the change.
 */
export const LEGAL_REVIEWED = false;
export const CONSENT_VERSION = "2026-12-20";
export const LEGAL_UPDATED = "20 December 2026";
