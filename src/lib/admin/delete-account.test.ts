import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import {
  deleteAccountFlow,
  purgeUserMedia,
  type DeleteAccountDeps,
  type PurgeStorage,
} from "./delete-account";

const UID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

function deps(over: Partial<DeleteAccountDeps> = {}) {
  const calls: string[] = [];
  const d: DeleteAccountDeps = {
    getSessionUser: async () => ({ id: UID, email: "a@b.co" }),
    getUsername: async () => "alice",
    verifyPassword: async () => (calls.push("verify"), true),
    purgeMedia: async () => void calls.push("purge"),
    deleteAuthUser: async () => void calls.push("delete"),
    afterDelete: async () => void calls.push("after"),
    rateLimited: () => false,
    ...over,
  };
  return { d, calls };
}
const input = { confirmUsername: "alice", password: "pw" };

describe("deleteAccountFlow", () => {
  it("runs verify -> purge storage -> delete user -> after, in that order", async () => {
    const { d, calls } = deps();
    expect(await deleteAccountFlow(d, input)).toEqual({ ok: true });
    expect(calls).toEqual(["verify", "purge", "delete", "after"]);
  });

  it("accepts the username case-insensitively and trimmed", async () => {
    const { d } = deps();
    expect(await deleteAccountFlow(d, { confirmUsername: "  ALICE ", password: "pw" })).toEqual({ ok: true });
  });

  it("does nothing without a session", async () => {
    const { d, calls } = deps({ getSessionUser: async () => null });
    const r = await deleteAccountFlow(d, input);
    expect(r.ok).toBe(false);
    expect(calls).toEqual([]);
  });

  it("does nothing when the typed username is another tenant's", async () => {
    const { d, calls } = deps();
    const r = await deleteAccountFlow(d, { confirmUsername: "bob", password: "pw" });
    expect(r.ok).toBe(false);
    expect(calls).toEqual([]);
  });

  it("deletes nothing on a wrong password", async () => {
    const { d, calls } = deps({ verifyPassword: async () => false });
    const r = await deleteAccountFlow(d, input);
    expect(r).toEqual({ ok: false, error: "Incorrect password." });
    expect(calls).toEqual([]);
  });

  it("deletes nothing on an empty password", async () => {
    const verify = vi.fn();
    const { d, calls } = deps({ verifyPassword: verify });
    const r = await deleteAccountFlow(d, { confirmUsername: "alice", password: "" });
    expect(r.ok).toBe(false);
    expect(verify).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it("does not delete the auth user when the storage purge fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { d, calls } = deps({
      purgeMedia: async () => {
        throw new Error("boom");
      },
    });
    const r = await deleteAccountFlow(d, input);
    expect(r.ok).toBe(false);
    expect(calls).not.toContain("delete");
    expect(calls).not.toContain("after");
  });

  it("reports a retryable error when the auth delete fails after the purge", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { d, calls } = deps({
      deleteAuthUser: async () => {
        throw new Error("boom");
      },
    });
    const r = await deleteAccountFlow(d, input);
    expect(r.ok).toBe(false);
    expect(calls).not.toContain("after");
  });

  it("refuses when rate limited, before checking anything else", async () => {
    const getUsername = vi.fn();
    const { d } = deps({ rateLimited: () => true, getUsername });
    expect((await deleteAccountFlow(d, input)).ok).toBe(false);
    expect(getUsername).not.toHaveBeenCalled();
  });

  it("ignores anything extra in the input: the target is always the session user", async () => {
    const deleteAuthUser = vi.fn();
    const { d } = deps({ deleteAuthUser });
    const sneaky = { ...input, userId: OTHER, id: OTHER } as never;
    await deleteAccountFlow(d, sneaky);
    expect(deleteAuthUser).toHaveBeenCalledWith(UID);
  });

  it("R6.2c: neither the flow nor the server action declares an account identifier", () => {
    const src =
      readFileSync("src/lib/admin/delete-account.ts", "utf8") +
      readFileSync("src/lib/admin/account.ts", "utf8");
    const inputType = /export interface DeleteAccountInput \{([^}]*)\}/.exec(src)![1];
    expect(inputType).not.toMatch(/\b(id|userId|uid|accountId)\b/i);
    expect(readFileSync("src/lib/admin/account.ts", "utf8")).toMatch(
      /export async function deleteOwnAccount\(input: DeleteAccountInput\)/,
    );
  });
});

// ─── storage purge against an in-memory bucket ──────────────────────────────

function bucket(paths: string[]) {
  const files = new Set(paths);
  const listed = (prefix: string) => {
    const seen = new Map<string, string | null>();
    for (const p of files) {
      if (!p.startsWith(prefix + "/")) continue;
      const rest = p.slice(prefix.length + 1);
      const [head, ...tail] = rest.split("/");
      seen.set(head, tail.length ? null : "id");
    }
    return [...seen].map(([name, id]) => ({ name, id }));
  };
  const storage: PurgeStorage = {
    list: async (prefix, { limit, offset }) => ({
      data: listed(prefix).slice(offset, offset + limit),
      error: null,
    }),
    remove: async (ps) => {
      for (const p of ps) files.delete(p);
      return { error: null };
    },
  };
  return { storage, files };
}

describe("purgeUserMedia", () => {
  it("removes every object under the user's prefix, including nested and more than one page", async () => {
    const mine = [
      ...Array.from({ length: 250 }, (_, i) => `${UID}/f${i}.png`),
      `${UID}/gallery/a.png`,
      `${UID}/gallery/deep/b.png`,
    ];
    const { storage, files } = bucket(mine);
    await purgeUserMedia(storage, UID);
    expect([...files].filter((p) => p.startsWith(UID))).toEqual([]);
  });

  it("leaves another tenant's files untouched", async () => {
    const theirs = [`${OTHER}/keep1.png`, `${OTHER}/sub/keep2.png`];
    const { storage, files } = bucket([`${UID}/a.png`, ...theirs]);
    await purgeUserMedia(storage, UID);
    expect([...files].sort()).toEqual([...theirs].sort());
  });

  it("refuses a prefix that is not a user id, so it can never list the bucket root", async () => {
    const list = vi.fn();
    const storage: PurgeStorage = { list, remove: vi.fn() };
    for (const bad of ["", "/", "..", "alice", UID + "/x", "11111111"]) {
      await expect(purgeUserMedia(storage, bad)).rejects.toThrow();
    }
    expect(list).not.toHaveBeenCalled();
  });

  it("propagates a list or remove failure", async () => {
    const failing: PurgeStorage = {
      list: async () => ({ data: null, error: { message: "nope" } }),
      remove: async () => ({ error: null }),
    };
    await expect(purgeUserMedia(failing, UID)).rejects.toThrow("nope");
    const { storage } = bucket([`${UID}/a.png`]);
    await expect(
      purgeUserMedia({ ...storage, remove: async () => ({ error: { message: "denied" } }) }, UID),
    ).rejects.toThrow("denied");
  });
});
