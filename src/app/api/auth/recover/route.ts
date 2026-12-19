import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createRateLimiter, clientIp } from "@/lib/rate-limit";
import { verifyTurnstile } from "@/lib/turnstile";
import { isEmail } from "@/lib/auth/credentials";

/**
 * Sends a password-reset code (an OTP, see supabase/email-templates/).
 *
 * The answer never depends on whether the address has an account: a distinct
 * "no such user" would let anyone enumerate who is registered. Everything after
 * validation, CAPTCHA and rate limiting therefore answers `{ ok: true }`.
 *
 * It lives on the server so Turnstile can be enforced; the code is then
 * verified in the browser with `verifyOtp`, which Supabase rate-limits itself.
 */

const limiter = createRateLimiter({ name: "recover", windowMs: 15 * 60 * 1000, max: 5 });

function toStr(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ ok: false, error: "Account recovery isn't available yet." }, { status: 500 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  // Honeypot: pretend success so bots do not retry.
  if (toStr(payload.company)) return NextResponse.json({ ok: true });

  const email = toStr(payload.email).trim();
  if (!isEmail(email)) {
    return NextResponse.json({ ok: false, error: "Please enter a valid email address." }, { status: 422 });
  }

  const ip = clientIp(req);
  if (await limiter.limited(ip)) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts from this connection. Please try again later." },
      { status: 429 },
    );
  }

  if (!(await verifyTurnstile(toStr(payload.turnstileToken), ip))) {
    return NextResponse.json(
      { ok: false, error: "Captcha verification failed. Please try again." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) {
    // Logged, not surfaced: the caller must not learn anything about the account.
    console.error("[recover] resetPasswordForEmail failed:", error.message);
  }
  return NextResponse.json({ ok: true });
}
