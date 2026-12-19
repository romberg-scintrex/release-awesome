import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRateLimiter, clientIp, isSharedRateLimit } from "./rate-limit";

const ENV = ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN"];

beforeEach(() => {
  for (const k of ENV) vi.stubEnv(k, "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function configure() {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.example.test/");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tok");
}

describe("in-memory fallback (nothing configured)", () => {
  it("allows up to max, then limits", async () => {
    const l = createRateLimiter({ name: "t1", windowMs: 1000, max: 2 });
    expect(await l.limited("a")).toBe(false);
    expect(await l.limited("a")).toBe(false);
    expect(await l.limited("a")).toBe(true);
  });

  it("counts keys separately", async () => {
    const l = createRateLimiter({ name: "t2", windowMs: 1000, max: 1 });
    expect(await l.limited("a")).toBe(false);
    expect(await l.limited("b")).toBe(false);
    expect(await l.limited("a")).toBe(true);
  });

  it("forgets after the window", async () => {
    vi.useFakeTimers();
    const l = createRateLimiter({ name: "t3", windowMs: 1000, max: 1 });
    await l.limited("a");
    expect(await l.limited("a")).toBe(true);
    vi.advanceTimersByTime(1001);
    expect(await l.limited("a")).toBe(false);
  });

  it("does not touch the network", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    await createRateLimiter({ name: "t4", windowMs: 1000, max: 1 }).limited("a");
    expect(f).not.toHaveBeenCalled();
    expect(isSharedRateLimit()).toBe(false);
  });
});

describe("shared counter (Upstash configured)", () => {
  it("is shared: the verdict comes from Redis, not from this instance", async () => {
    configure();
    expect(isSharedRateLimit()).toBe(true);
    const f = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ result: 7 }, { result: 1 }]), { status: 200 }),
    );
    vi.stubGlobal("fetch", f);

    // Another instance already spent the budget; this one has seen nothing.
    const l = createRateLimiter({ name: "register", windowMs: 60_000, max: 5 });
    expect(await l.limited("1.2.3.4")).toBe(true);

    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://redis.example.test/pipeline");
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(JSON.parse(init.body)).toEqual([
      ["INCR", "rl:register:1.2.3.4"],
      ["PEXPIRE", "rl:register:1.2.3.4", "60000", "NX"],
    ]);
  });

  it("allows while the shared count is within max", async () => {
    configure();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify([{ result: 5 }, { result: 0 }]))),
    );
    expect(await createRateLimiter({ name: "x", windowMs: 1000, max: 5 }).limited("k")).toBe(false);
  });

  it("namespaces by limiter name", async () => {
    configure();
    const f = vi.fn().mockImplementation(async () => new Response(JSON.stringify([{ result: 1 }, { result: 1 }])));
    vi.stubGlobal("fetch", f);
    await createRateLimiter({ name: "contact-ip", windowMs: 1000, max: 5 }).limited("k");
    await createRateLimiter({ name: "register", windowMs: 1000, max: 5 }).limited("k");
    const keys = f.mock.calls.map((c) => JSON.parse(c[1].body)[0][1]);
    expect(keys).toEqual(["rl:contact-ip:k", "rl:register:k"]);
  });

  it("also reads the Vercel KV variable names", async () => {
    vi.stubEnv("KV_REST_API_URL", "https://kv.example.test");
    vi.stubEnv("KV_REST_API_TOKEN", "kv");
    expect(isSharedRateLimit()).toBe(true);
  });

  it.each([
    ["a network error", () => vi.fn().mockRejectedValue(new Error("down"))],
    ["a non-2xx answer", () => vi.fn().mockResolvedValue(new Response("no", { status: 500 }))],
    ["an unreadable body", () => vi.fn().mockResolvedValue(new Response("not json"))],
    ["a result that is not a number", () => vi.fn().mockResolvedValue(new Response(JSON.stringify([{ error: "x" }])))],
  ])("fails open to the in-memory counter on %s", async (_n, mk) => {
    configure();
    vi.stubGlobal("fetch", mk());
    const l = createRateLimiter({ name: `fo-${_n}`, windowMs: 1000, max: 1 });
    expect(await l.limited("a")).toBe(false); // never throws, never blocks on an outage
    expect(await l.limited("a")).toBe(true); // still limits, per instance
  });
});

describe("clientIp", () => {
  const req = (h: Record<string, string>) => new Request("http://x.test", { headers: h });
  it("prefers x-real-ip", () => expect(clientIp(req({ "x-real-ip": " 9.9.9.9 " }))).toBe("9.9.9.9"));
  it("takes the last x-forwarded-for entry, not the client-supplied first", () =>
    expect(clientIp(req({ "x-forwarded-for": "6.6.6.6, 1.1.1.1" }))).toBe("1.1.1.1"));
  it("falls back to unknown", () => expect(clientIp(req({}))).toBe("unknown"));
});
