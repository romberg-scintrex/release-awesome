import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/register/route";
import { CONSENT_VERSION } from "@/lib/legal";

// vi.mock factories are hoisted above every top-level const, so the doubles
// have to be created inside vi.hoisted or the factories capture them before
// initialisation.
const h = vi.hoisted(() => ({
  /** Mutable, so the unconfigured path is reachable without module resets. */
  cfg: { configured: true },
  signUp: vi.fn(),
  verifyTurnstile: vi.fn(),
  checkUsername: vi.fn(),
  /** Row the profiles read-back returns; null = not found. */
  profileRow: { current: null as { username: string } | null },
}));

vi.mock("@/lib/supabase/config", () => ({
  SUPABASE_URL: "http://localhost:54321",
  SUPABASE_ANON_KEY: "anon-key",
  get isSupabaseConfigured() {
    return h.cfg.configured;
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { signUp: h.signUp },
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: h.profileRow.current, error: null }) }),
      }),
    }),
  }),
}));

vi.mock("@/lib/turnstile", () => ({ verifyTurnstile: h.verifyTurnstile }));

// Keep the real, pure format helpers; stub only the part that needs a database.
vi.mock("@/lib/username", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/username")>()),
  checkUsername: h.checkUsername,
}));

const { cfg, signUp, verifyTurnstile, checkUsername, profileRow } = h;

let ipCounter = 0;
function uniqueIp(): string {
  return `10.0.${Math.floor(ipCounter / 256)}.${ipCounter++ % 256}`;
}

function makeRequest(body: Record<string, unknown>, ip?: string): Request {
  return new Request("http://localhost:3000/api/register", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-real-ip": ip ?? uniqueIp() },
    body: JSON.stringify(body),
  });
}

const VALID = {
  username: "dimasyudhana",
  name: "Dimas Y",
  email: "dimas@example.com",
  password: "a-good-password",
  consent: true,
  turnstileToken: "tok",
};

beforeEach(() => {
  vi.clearAllMocks();
  cfg.configured = true;
  verifyTurnstile.mockResolvedValue(true);
  checkUsername.mockResolvedValue(null);
  signUp.mockResolvedValue({
    data: { session: { access_token: "x" }, user: { id: "u-1" } },
    error: null,
  });
  profileRow.current = { username: "dimasyudhana" };
});

describe("POST /api/register", () => {
  it("returns 500 when Supabase is not configured", async () => {
    cfg.configured = false;
    const res = await POST(makeRequest(VALID));
    expect(res.status).toBe(500);
    expect(signUp).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid JSON", async () => {
    const req = new Request("http://localhost:3000/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": uniqueIp() },
      body: "not json",
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("silently accepts a honeypot submission and creates nothing", async () => {
    const res = await POST(makeRequest({ ...VALID, company: "ACME" }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
    expect(signUp).not.toHaveBeenCalled();
    // Dropped before the captcha is even consulted.
    expect(verifyTurnstile).not.toHaveBeenCalled();
  });

  it.each([
    ["ab", "too short"],
    ["a--b", "doubled hyphen"],
    ["john_doe", "underscore"],
    ["john.doe", "dot"],
    ["-john", "leading hyphen"],
    ["john doe", "space"],
    ["", "empty"],
  ])("rejects the username %s (%s) with 422", async (username) => {
    const res = await POST(makeRequest({ ...VALID, username }));
    expect(res.status).toBe(422);
    expect(signUp).not.toHaveBeenCalled();
  });

  it("normalises case rather than rejecting it", async () => {
    // "ADMIN" lowercases to a well-formed username, so format is not the
    // objection - being reserved is. The trigger agrees: it compares the
    // sanitised value against lower(requested), not against the raw input.
    checkUsername.mockResolvedValue("reserved");
    const res = await POST(makeRequest({ ...VALID, username: "ADMIN" }));
    expect(res.status).toBe(409);
    expect(checkUsername).toHaveBeenCalledWith("admin");
  });

  it("rejects a malformed email", async () => {
    const res = await POST(makeRequest({ ...VALID, email: "nope" }));
    expect(res.status).toBe(422);
    expect(signUp).not.toHaveBeenCalled();
  });

  it.each([["short", "under 8"], ["x".repeat(73), "over 72"]])(
    "rejects a password that is %s",
    async (password) => {
      const res = await POST(makeRequest({ ...VALID, password }));
      expect(res.status).toBe(422);
      expect(signUp).not.toHaveBeenCalled();
    },
  );

  it("rate limits after the third attempt from one IP", async () => {
    const ip = "203.0.113.7";
    for (let i = 0; i < 3; i++) {
      const res = await POST(makeRequest(VALID, ip));
      expect(res.status).toBe(200);
    }
    const res = await POST(makeRequest(VALID, ip));
    expect(res.status).toBe(429);
  });

  // Feature: platform-homepage-signup, Property 7: registration is inert without a valid captcha
  it("creates no account when the captcha fails", async () => {
    verifyTurnstile.mockResolvedValue(false);
    const res = await POST(makeRequest(VALID));
    expect(res.status).toBe(400);
    expect(signUp).not.toHaveBeenCalled();
    // And the username was never even looked up.
    expect(checkUsername).not.toHaveBeenCalled();
  });

  it("returns 409 for a reserved username", async () => {
    checkUsername.mockResolvedValue("reserved");
    const res = await POST(makeRequest({ ...VALID, username: "admin" }));
    expect(res.status).toBe(409);
    expect(signUp).not.toHaveBeenCalled();
  });

  it("returns 409 for a taken username", async () => {
    checkUsername.mockResolvedValue("taken");
    const res = await POST(makeRequest(VALID));
    expect(res.status).toBe(409);
    expect(signUp).not.toHaveBeenCalled();
  });

  it("creates the account and passes the username through to the trigger", async () => {
    const res = await POST(makeRequest({ ...VALID, username: "  DimasYudhana  " }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, username: "dimasyudhana" });
    expect(signUp).toHaveBeenCalledWith({
      email: VALID.email,
      password: VALID.password,
      // normalised, and in raw_user_meta_data where handle_new_user reads it,
      // together with the consent record the trigger requires
      options: {
        data: { username: "dimasyudhana", name: "Dimas Y", consent: true, consent_version: CONSENT_VERSION },
      },
    });
  });

  it("returns the username the trigger wrote, not the one requested", async () => {
    profileRow.current = { username: "dimasyudhana-1" };
    const res = await POST(makeRequest(VALID));
    await expect(res.json()).resolves.toEqual({ ok: true, username: "dimasyudhana-1" });
  });

  it("falls back to the requested username if the read-back fails", async () => {
    profileRow.current = null;
    const res = await POST(makeRequest(VALID));
    await expect(res.json()).resolves.toEqual({ ok: true, username: "dimasyudhana" });
  });

  describe("consent", () => {
    it.each([
      ["absent", undefined],
      ["false", false],
      ["the string 'true'", "true"],
      ["1", 1],
      ["null", null],
    ])("refuses a signup whose consent is %s, and creates nothing", async (_label, consent) => {
      const body: Record<string, unknown> = { ...VALID };
      if (consent === undefined) delete body.consent;
      else body.consent = consent;
      const res = await POST(makeRequest(body));
      expect(res.status).toBe(422);
      expect(signUp).not.toHaveBeenCalled();
      expect(verifyTurnstile).not.toHaveBeenCalled();
    });

    it("sends a version in the format the database requires", async () => {
      await POST(makeRequest(VALID));
      const opts = signUp.mock.calls[0][0].options.data;
      expect(opts.consent_version).toMatch(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/);
    });

    it("ignores a consent_version supplied by the client", async () => {
      await POST(makeRequest({ ...VALID, consent_version: "1999-01-01" }));
      expect(signUp.mock.calls[0][0].options.data.consent_version).toBe(CONSENT_VERSION);
    });

    it("maps CONSENT_REQUIRED from the trigger to the readable message", async () => {
      signUp.mockResolvedValue({
        data: {},
        error: { message: "CONSENT_REQUIRED: accept the terms" },
      });
      const res = await POST(makeRequest(VALID));
      expect(res.status).toBe(422);
      const body = await res.json();
      expect(body.error).toMatch(/Terms and Privacy/);
    });
  });

  it("reports confirmEmail when signUp returns no session", async () => {
    signUp.mockResolvedValue({ data: { session: null, user: { id: "u1" } }, error: null });
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await POST(makeRequest(VALID));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, confirmEmail: true });
    // the misconfiguration is reported where the operator will see it
    expect(err).toHaveBeenCalledWith(expect.stringContaining("Confirm email"));
    err.mockRestore();
  });

  it("maps a trigger exception that survives the round trip", async () => {
    // handle_new_user raises with a parseable prefix; Supabase usually masks it,
    // which is why checkUsername runs first - but map it when it does arrive.
    signUp.mockResolvedValue({
      data: {},
      error: { message: "USERNAME_TAKEN: dimasyudhana is already taken" },
    });
    const res = await POST(makeRequest(VALID));
    expect(res.status).toBe(409);
  });

  it("returns 502 for an unrecognised signUp failure", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    signUp.mockResolvedValue({ data: {}, error: { message: "smtp exploded" } });
    const res = await POST(makeRequest(VALID));
    expect(res.status).toBe(502);
    err.mockRestore();
  });
});


describe("display name", () => {
  it("is required: without it nothing is created", async () => {
    for (const name of [undefined, "", "   ", 5]) {
      const res = await POST(makeRequest({ ...VALID, name }));
      expect(res.status).toBe(422);
    }
    expect(signUp).not.toHaveBeenCalled();
  });

  it.each(["<script>", "a\u0007b", "x".repeat(81)])("refuses %j", async (name) => {
    const res = await POST(makeRequest({ ...VALID, name }));
    expect(res.status).toBe(422);
    expect(signUp).not.toHaveBeenCalled();
  });

  it("is trimmed, collapsed and passed to the database as the name", async () => {
    await POST(makeRequest({ ...VALID, name: "  Jane    Doe " }));
    expect(signUp.mock.calls[0][0].options.data.name).toBe("Jane Doe");
  });
});
