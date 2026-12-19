import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { acceptConsentFlow } from "./consent";

const mk = (over = {}) => {
  const stamp = vi.fn(async () => {});
  return { stamp, deps: { getSessionUserId: async () => "u1", stamp, ...over } };
};

describe("acceptConsentFlow", () => {
  it("stamps the session user when accepted is exactly true", async () => {
    const { deps, stamp } = mk();
    expect(await acceptConsentFlow(deps, true)).toEqual({ ok: true });
    expect(stamp).toHaveBeenCalledWith("u1");
  });

  it.each([false, "true", 1, null, undefined, {}])("does nothing for %j", async (v) => {
    const { deps, stamp } = mk();
    expect((await acceptConsentFlow(deps, v)).ok).toBe(false);
    expect(stamp).not.toHaveBeenCalled();
  });

  it("does nothing without a session", async () => {
    const { deps, stamp } = mk({ getSessionUserId: async () => null });
    expect((await acceptConsentFlow(deps, true)).ok).toBe(false);
    expect(stamp).not.toHaveBeenCalled();
  });

  it("reports failure, without claiming success, when the write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { deps } = mk({ stamp: async () => { throw new Error("db"); } });
    expect((await acceptConsentFlow(deps, true)).ok).toBe(false);
  });

  it("the server action takes no version and no account id from the client", () => {
    const src = readFileSync("src/lib/admin/account.ts", "utf8");
    expect(src).toMatch(/export async function acceptConsent\(accepted: boolean\)/);
    expect(src).toMatch(/consent_version: CONSENT_VERSION/);
  });
});
