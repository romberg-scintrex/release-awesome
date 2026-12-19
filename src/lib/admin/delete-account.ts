import { normalizeUsername } from "@/lib/username";

/**
 * The order of operations for permanent self-deletion (ADR-023), with every
 * side effect injected so the order and the refusals can be tested without a
 * database. `account.ts` wires the real Supabase calls in.
 *
 * Deliberately has NO parameter that names an account: the target is whoever
 * `getSessionUser` says is signed in, and nothing the caller passes can change
 * that. The typed username is a deliberate-act check, compared to the session
 * user's own profile - it is never used to look an account up.
 */

export interface DeleteAccountInput {
  confirmUsername: string;
  password: string;
}

export interface DeleteAccountDeps {
  getSessionUser: () => Promise<{ id: string; email: string | null } | null>;
  getUsername: (userId: string) => Promise<string | null>;
  /** True only when the email/password pair authenticates. Must not touch the session. */
  verifyPassword: (email: string, password: string) => Promise<boolean>;
  /** Removes every file under the user's prefix. Throws on failure. */
  purgeMedia: (userId: string) => Promise<void>;
  /** Deletes the auth user; FKs cascade the rest. Throws on failure. */
  deleteAuthUser: (userId: string) => Promise<void>;
  /** Ends the session and revalidates `/{username}` and `/`. Must not throw. */
  afterDelete: (username: string) => Promise<void>;
  /** True when this user has made too many attempts. */
  rateLimited: (userId: string) => boolean | Promise<boolean>;
}

export type DeleteAccountResult = { ok: true } | { ok: false; error: string };

const fail = (error: string): DeleteAccountResult => ({ ok: false, error });

export async function deleteAccountFlow(
  deps: DeleteAccountDeps,
  input: DeleteAccountInput,
): Promise<DeleteAccountResult> {
  const confirm = typeof input?.confirmUsername === "string" ? input.confirmUsername : "";
  const password = typeof input?.password === "string" ? input.password : "";

  const user = await deps.getSessionUser();
  if (!user) return fail("Please sign in again.");

  if (await deps.rateLimited(user.id)) {
    return fail("Too many attempts. Please try again later.");
  }

  const username = await deps.getUsername(user.id);
  if (!username) return fail("Your account could not be found.");

  if (normalizeUsername(confirm) !== normalizeUsername(username)) {
    return fail("The username you typed does not match yours.");
  }

  if (!user.email || !password || !(await deps.verifyPassword(user.email, password))) {
    return fail("Incorrect password.");
  }

  // Storage is not in the foreign-key chain, so it is purged first: a failure
  // here leaves a whole, retryable account. The reverse order would leave
  // public files with no owner.
  try {
    await deps.purgeMedia(user.id);
  } catch (e) {
    console.error("[delete-account] storage purge failed:", e instanceof Error ? e.message : e);
    return fail("We could not remove your files, so nothing was deleted. Please try again.");
  }

  try {
    await deps.deleteAuthUser(user.id);
  } catch (e) {
    console.error("[delete-account] auth delete failed:", e instanceof Error ? e.message : e);
    return fail("Your files were removed but the account could not be deleted. Please try again.");
  }

  await deps.afterDelete(username);
  return { ok: true };
}

// ─── Storage purge ──────────────────────────────────────────────────────────

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface StorageEntry {
  name: string;
  /** Folders come back without an id. */
  id: string | null;
}

export interface PurgeStorage {
  list: (
    prefix: string,
    opts: { limit: number; offset: number },
  ) => Promise<{ data: StorageEntry[] | null; error: { message: string } | null }>;
  remove: (paths: string[]) => Promise<{ error: { message: string } | null }>;
}

const PAGE = 100;
const MAX_ROUNDS = 1000; // a runaway guard, not a limit anyone should reach
const MAX_DEPTH = 5;

/**
 * Removes everything under `{userId}/` in the bucket. The Storage API has no
 * prefix delete, so it lists and removes in batches, descending into folders.
 *
 * Refuses anything that is not a UUID. An empty or short prefix would list the
 * root of the bucket, i.e. every tenant's files; this is the one line that
 * stands between a bug and that.
 */
export async function purgeUserMedia(storage: PurgeStorage, userId: string): Promise<void> {
  if (!UUID_RE.test(userId)) throw new Error("refusing to purge: not a user id");
  await purgeFolder(storage, userId, 0);
}

async function purgeFolder(storage: PurgeStorage, folder: string, depth: number): Promise<void> {
  if (depth > MAX_DEPTH) throw new Error("storage tree too deep");

  for (let round = 0; round < MAX_ROUNDS; round++) {
    // Always page from 0: removing the entries shifts everything after them.
    const { data, error } = await storage.list(folder, { limit: PAGE, offset: 0 });
    if (error) throw new Error(error.message);
    const entries = data ?? [];
    if (entries.length === 0) return;

    const files = entries.filter((e) => e.id !== null).map((e) => `${folder}/${e.name}`);
    const folders = entries.filter((e) => e.id === null).map((e) => `${folder}/${e.name}`);

    for (const sub of folders) await purgeFolder(storage, sub, depth + 1);

    if (files.length > 0) {
      const { error: removeError } = await storage.remove(files);
      if (removeError) throw new Error(removeError.message);
    } else if (folders.length === entries.length) {
      // Only (now empty) folders left; they vanish with their last object.
      return;
    }
  }
  throw new Error("storage purge did not converge");
}
