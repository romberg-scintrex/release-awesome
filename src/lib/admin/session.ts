import { createClient } from "@/lib/supabase/server";
import type { ProfileStatus } from "@/lib/types";

export interface OwnProfile {
  id: string;
  username: string;
  status: ProfileStatus;
  email: string | null;
  /** The terms version this account accepted, or null (never recorded). */
  consentVersion: string | null;
}

/**
 * The signed-in user's own profile, or null. `getUser()` validates the JWT with
 * the auth server (unlike the spoofable `getSession()`), and the profile is read
 * by that user's id - the caller never passes an id or a username in.
 */
export async function requireOwnProfile(): Promise<OwnProfile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, username, status, consent_version")
    .eq("id", user.id)
    .maybeSingle();
  if (!data || typeof data.username !== "string" || !data.username) return null;

  return {
    id: user.id,
    username: data.username,
    status: data.status === "approved" ? "approved" : "suspended",
    email: user.email ?? null,
    consentVersion: typeof data.consent_version === "string" ? data.consent_version : null,
  };
}
