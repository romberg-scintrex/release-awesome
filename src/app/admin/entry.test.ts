/**
 * `/admin` and `/admin/<anything>` are redirect stubs into the signed-in user's
 * own panel. The crafted-URL cases matter: the sub-path must only ever be
 * appended under the SESSION user's `/:username/admin`, never choose whose panel
 * opens or change the shape of the target.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({ own: vi.fn() }));

vi.mock("@/lib/admin/session", () => ({ requireOwnProfile: h.own }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import Entry from "./page";
import Legacy from "./[...rest]/page";

const alice = { id: "u1", username: "alice", status: "approved", email: "a@b.c" };

async function dest(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    const m = /^REDIRECT:(.*)$/.exec((e as Error).message);
    if (m) return m[1];
    throw e;
  }
  throw new Error("did not redirect");
}

beforeEach(() => {
  vi.clearAllMocks();
  h.own.mockResolvedValue(alice);
});

describe("/admin", () => {
  it("sends a signed-in user to their own panel", async () => {
    expect(await dest(Entry())).toBe("/alice/admin");
  });
  it("sends a user with no profile to sign in rather than guessing", async () => {
    h.own.mockResolvedValue(null);
    expect(await dest(Entry())).toBe("/login");
  });
});

describe("/admin/<old path>", () => {
  const go = (rest: string[]) => dest(Legacy({ params: Promise.resolve({ rest }) }));

  it("keeps the sub-page under the session user's panel", async () => {
    expect(await go(["projects", "new"])).toBe("/alice/admin/projects/new");
  });

  it("signed out goes to sign in", async () => {
    h.own.mockResolvedValue(null);
    expect(await go(["projects"])).toBe("/login");
  });

  it.each([
    [["..", "bob", "admin"]],
    [["%2e%2e", "bob"]],
    [["x?next=//evil.example"]],
    [["x#frag"]],
    [["a%2Fb"]],
  ])("a crafted path %j cannot leave /alice/admin or change the target's shape", async (rest) => {
    const to = await go(rest);
    expect(to.startsWith("/alice/admin/")).toBe(true);
    expect(to).not.toMatch(/\/\.\.(\/|$)/);
    expect(to).not.toContain("?");
    expect(to).not.toContain("#");
    expect(to).not.toContain("//");
  });
});
