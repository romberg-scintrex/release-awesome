/**
 * Rate limiting for public POST endpoints: shared when configured, in-memory
 * when not. ADR-011 (the in-memory baseline) is superseded by ADR-028.
 *
 * A serverless instance is short-lived and there are many of them, so an
 * in-memory counter limits one instance, not the caller: an attacker spread over
 * instances (or just over cold starts) is barely limited at all. When an Upstash
 * Redis (or Vercel KV, which is Upstash) is configured, the counter lives there
 * and is shared by every instance.
 *
 *   UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN   (or KV_REST_API_URL / KV_REST_API_TOKEN)
 *
 * It talks to Upstash's REST API with `fetch`, so there is no client library.
 *
 * Failure policy: FAIL OPEN, onto the in-memory counter. If Redis is down, slow
 * or answers nonsense, registration and contact must keep working - a limiter
 * outage must not become a platform outage - and Turnstile is still in front of
 * every one of these endpoints. The limiter is a second layer, not the only one.
 * Not a security boundary on its own, and nothing here should be described as one.
 */

export interface RateLimiter {
  /** Records a hit for `key`; resolves true when it has exceeded the window. */
  limited: (key: string) => Promise<boolean>;
}

interface Options {
  /**
   * Namespaces the shared counter, so the contact limiter's "5 per 10 minutes"
   * for an address cannot spend the register limiter's budget for the same one.
   */
  name: string;
  windowMs: number;
  max: number;
}

interface RedisConfig {
  url: string;
  token: string;
}

function redisConfig(): RedisConfig | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

/** Whether limits are shared across instances. Surfaced for diagnostics only. */
export function isSharedRateLimit(): boolean {
  return redisConfig() !== null;
}

const REDIS_TIMEOUT_MS = 1500;

/**
 * Fixed-window counter in Redis: INCR the key, and on the first hit of a window
 * set its expiry. Returns the count, or null when Redis could not answer.
 *
 * `PEXPIRE ... NX` only sets an expiry when none exists, so later hits do not
 * push the window out; the key disappears on its own and nothing needs a sweep.
 */
async function redisHit(
  cfg: RedisConfig,
  key: string,
  windowMs: number,
): Promise<number | null> {
  try {
    const res = await fetch(`${cfg.url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        ["INCR", key],
        ["PEXPIRE", key, String(windowMs), "NX"],
      ]),
      cache: "no-store",
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const out = (await res.json()) as Array<{ result?: unknown; error?: string }>;
    const count = out?.[0]?.result;
    return typeof count === "number" && Number.isFinite(count) ? count : null;
  } catch {
    return null;
  }
}

function memoryCounter(windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string): number => {
    const now = Date.now();
    // Opportunistic sweep: drop any key whose most recent hit has aged out, so
    // the map cannot grow without bound on a long-lived instance.
    for (const [k, times] of hits) {
      if (times.length === 0 || now - times.at(-1)! >= windowMs) hits.delete(k);
    }
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    recent.push(now);
    hits.set(key, recent);
    return recent.length;
  };
}

export function createRateLimiter({ name, windowMs, max }: Options): RateLimiter {
  const memory = memoryCounter(windowMs);

  return {
    async limited(key: string): Promise<boolean> {
      const cfg = redisConfig();
      if (cfg) {
        const count = await redisHit(cfg, `rl:${name}:${key}`, windowMs);
        if (count !== null) return count > max;
        // Redis failed: fall through to this instance's own counter.
      }
      return memory(key) > max;
    },
  };
}

/**
 * Best guess at the caller's address.
 *
 * Takes the **last** entry of `x-forwarded-for`, which is the one appended by
 * the nearest proxy and therefore the hardest for a client to spoof. Earlier
 * entries are client-supplied and must not be trusted.
 */
export function clientIp(req: Request): string {
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",").at(-1)!.trim();
  return "unknown";
}
