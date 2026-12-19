import { CONSENT_VERSION } from "@/lib/legal";

/**
 * True when the account has not accepted the CURRENT terms: it has no recorded
 * consent at all (every account that predates migration 0009) or it accepted a
 * different version. A newer version in the database than in code (a rolled-back
 * deploy) also counts, so the answer never silently flips to "fine".
 */
export function needsConsent(profile: { consentVersion: string | null }): boolean {
  return profile.consentVersion !== CONSENT_VERSION;
}
