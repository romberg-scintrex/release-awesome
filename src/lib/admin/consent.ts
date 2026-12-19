/**
 * Recording a re-consent (ADR-022, requirement 8.8).
 *
 * `profiles.consented_at` / `consent_version` are protected from tenant writes
 * by `profiles_protect_columns`, so the stamp is written by the service role
 * (injected as `stamp`). The version is the SERVER's current one - the client
 * only says "I accept" and never names which text - and the user is always the
 * session user: there is no account parameter.
 */
export interface AcceptConsentDeps {
  getSessionUserId: () => Promise<string | null>;
  /** Writes consented_at = now and consent_version = current for this user. Throws on failure. */
  stamp: (userId: string) => Promise<void>;
}

export type AcceptConsentResult = { ok: true } | { ok: false; error: string };

export async function acceptConsentFlow(
  deps: AcceptConsentDeps,
  accepted: unknown,
): Promise<AcceptConsentResult> {
  // Strictly `true`: a string or a missing field is not an affirmative act.
  if (accepted !== true) return { ok: false, error: "Please tick the box to accept." };

  const userId = await deps.getSessionUserId();
  if (!userId) return { ok: false, error: "Please sign in again." };

  try {
    await deps.stamp(userId);
  } catch (e) {
    console.error("[consent] stamp failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "We could not record your acceptance. Please try again." };
  }
  return { ok: true };
}
