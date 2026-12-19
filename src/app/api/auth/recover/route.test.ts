import { describe, it, expect, vi, beforeEach } from "vitest";

const resetPasswordForEmail = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { resetPasswordForEmail } }),
}));
vi.mock("@/lib/supabase/config", () => ({ isSupabaseConfigured: true }));
const verify = vi.fn();
vi.mock("@/lib/turnstile", () => ({ verifyTurnstile: (...a: unknown[]) => verify(...a) }));

import { POST } from "./route";

let n = 0;
function req(body: unknown, ip?: string) {
  return new Request("http://x/api/auth/recover", {
    method: "POST",
    headers: { "x-forwarded-for": ip ?? `10.0.0.${++n}` },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  resetPasswordForEmail.mockReset().mockResolvedValue({ error: null });
  verify.mockReset().mockResolvedValue(true);
});

describe("POST /api/auth/recover", () => {
  it("sends the code and answers ok", async () => {
    const res = await POST(req({ email: "a@b.co" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(resetPasswordForEmail).toHaveBeenCalledWith("a@b.co");
  });

  it("answers the same when Supabase errors, so accounts cannot be enumerated", async () => {
    resetPasswordForEmail.mockResolvedValue({ error: { message: "User not found" } });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await POST(req({ email: "ghost@b.co" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    spy.mockRestore();
  });

  it("rejects a malformed email without calling Supabase", async () => {
    const res = await POST(req({ email: "nope" }));
    expect(res.status).toBe(422);
    expect(resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("rejects a failed captcha without calling Supabase", async () => {
    verify.mockResolvedValue(false);
    const res = await POST(req({ email: "a@b.co" }));
    expect(res.status).toBe(400);
    expect(resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("honeypot pretends success and sends nothing", async () => {
    const res = await POST(req({ email: "a@b.co", company: "bot" }));
    expect(await res.json()).toEqual({ ok: true });
    expect(resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("rate limits one IP", async () => {
    let last = 200;
    for (let i = 0; i < 6; i++) last = (await POST(req({ email: "a@b.co" }, "9.9.9.9"))).status;
    expect(last).toBe(429);
  });
});
