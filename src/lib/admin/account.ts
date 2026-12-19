"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_MEDIA_BUCKET, SUPABASE_URL } from "@/lib/supabase/config";
import { createRateLimiter } from "@/lib/rate-limit";
import { CONSENT_VERSION } from "@/lib/legal";
import { adminPath } from "@/lib/admin/paths";
import { acceptConsentFlow, type AcceptConsentResult } from "@/lib/admin/consent";
import {
  deleteAccountFlow,
  purgeUserMedia,
  type DeleteAccountInput,
  type DeleteAccountResult,
} from "@/lib/admin/delete-account";

const limiter = createRateLimiter({ name: "delete-account", windowMs: 15 * 60 * 1000, max: 5 });

/**
 * Permanently deletes the signed-in user's own account (ADR-023).
 *
 * It takes no account identifier: the target is the session user, and the typed
 * username only has to match that user's own. If the service-role key is not
 * configured it refuses - there is no fallback that deletes less safely.
 *
 * Needs an explicit `{ ok, error }` result rather than a redirect, so the dialog
 * can show the error and keep the user's input.
 */
export async function deleteOwnAccount(input: DeleteAccountInput): Promise<DeleteAccountResult> {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    console.error("[delete-account] SUPABASE_SERVICE_ROLE_KEY is not set - refusing.");
    return { ok: false, error: "Account deletion isn't available. Please contact the administrator." };
  }

  const supabase = await createClient();
  const admin = createSupabaseClient(SUPABASE_URL, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return deleteAccountFlow(
    {
      getSessionUser: async () => {
        const { data } = await supabase.auth.getUser();
        return data.user ? { id: data.user.id, email: data.user.email ?? null } : null;
      },
      getUsername: async (userId) => {
        const { data } = await supabase.from("profiles").select("username").eq("id", userId).maybeSingle();
        return data && typeof data.username === "string" ? data.username : null;
      },
      verifyPassword: async (email, password) => {
        // A throwaway client that persists nothing, so the real session cookie is untouched.
        const fresh = createSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { error } = await fresh.auth.signInWithPassword({ email, password });
        return !error;
      },
      purgeMedia: (userId) =>
        purgeUserMedia(
          {
            list: (prefix, opts) => admin.storage.from(SUPABASE_MEDIA_BUCKET).list(prefix, opts),
            remove: (paths) => admin.storage.from(SUPABASE_MEDIA_BUCKET).remove(paths),
          },
          userId,
        ),
      deleteAuthUser: async (userId) => {
        const { error } = await admin.auth.admin.deleteUser(userId);
        if (error) throw new Error(error.message);
      },
      afterDelete: async (username) => {
        try {
          await supabase.auth.signOut();
        } catch {
          /* the user is gone; the cookie is useless either way */
        }
        revalidatePath(`/${username}`, "layout");
        revalidatePath("/");
      },
      rateLimited: (userId) => limiter.limited(userId),
    },
    input,
  );
}

/**
 * Records that the signed-in user accepted the CURRENT terms. Service role,
 * because the consent columns are protected from tenant writes; the user is the
 * session user and the version is the server's. See lib/admin/consent.ts.
 */
export async function acceptConsent(accepted: boolean): Promise<AcceptConsentResult> {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    console.error("[consent] SUPABASE_SERVICE_ROLE_KEY is not set - cannot record consent.");
    return { ok: false, error: "Consent can't be recorded right now. Please contact the administrator." };
  }
  const supabase = await createClient();
  const admin = createSupabaseClient(SUPABASE_URL, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let username: string | null = null;
  const result = await acceptConsentFlow(
    {
      getSessionUserId: async () => {
        const { data } = await supabase.auth.getUser();
        return data.user?.id ?? null;
      },
      stamp: async (userId) => {
        const { data, error } = await admin
          .from("profiles")
          .update({ consented_at: new Date().toISOString(), consent_version: CONSENT_VERSION })
          .eq("id", userId)
          .select("username")
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) throw new Error("no profile row updated");
        username = typeof data.username === "string" ? data.username : null;
      },
    },
    accepted,
  );
  if (result.ok && username) revalidatePath(adminPath(username), "layout");
  return result;
}
