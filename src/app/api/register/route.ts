import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createRateLimiter, clientIp } from "@/lib/rate-limit";
import { verifyTurnstile } from "@/lib/turnstile";
import {
  normalizeUsername,
  isValidUsernameFormat,
  checkUsername,
  USERNAME_ERROR_MESSAGE,
} from "@/lib/username";
import { CONSENT_VERSION } from "@/lib/legal";
import { isEmail, validatePassword } from "@/lib/auth/credentials";

/**
 * Registration backend.
 *
 * Security layers, in the same order as /api/contact:
 *   1. Honeypot   — a hidden field real users never fill.
 *   2. Rate limit — per-IP, in-memory, best-effort. Tighter than the contact
 *                   form: a flood of accounts is worse than a flood of email,
 *                   because every one of them squats a username.
 *   3. Validation — username, email and password re-checked server-side.
 *   4. Turnstile  — Cloudflare CAPTCHA verified server-side.
 *   5. Username   — reserved and taken checked before signUp, so the caller
 *                   gets a specific reason.
 *   6. Consent    — `consent === true` is required. It is re-enforced in the database
 *                   (handle_new_user raises CONSENT_REQUIRED), because the anon key
 *                   is public and a direct auth.signUp skips this route entirely.
 * Then the account is created and the tenant is signed in.
 *
 * Why step 5 exists even though handle_new_user() already enforces all of it:
 * Supabase Auth generally reports a trigger exception as a generic
 * "Database error saving new user", so the trigger's own USERNAME_* message
 * usually does not survive the round trip. The pre-check is what makes the
 * error readable; the trigger is what makes it correct.
 */

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_PER_WINDOW = 3;
const limiter = createRateLimiter({ name: "register", windowMs: WINDOW_MS, max: MAX_PER_WINDOW });


/** The display name shown on the portfolio; without one it would default to the email. */
const NAME_MAX = 80;

const CONSENT_MESSAGE = "Please accept the Terms and Privacy notice to create an account.";

function bad(error: string, status = 422) {
  return NextResponse.json({ ok: false, error }, { status });
}

function toStr(value: unknown): string {
  return typeof value === "string" ? value : "";
}


/**
 * Last-resort mapping for a trigger exception that does reach us. The prefixes
 * are raised by handle_new_user in 0006_platform_signup.sql.
 */
function fromTriggerError(message: string): { error: string; status: number } | null {
  if (message.includes("USERNAME_RESERVED")) {
    return { error: USERNAME_ERROR_MESSAGE.reserved, status: 409 };
  }
  if (message.includes("USERNAME_TAKEN")) {
    return { error: USERNAME_ERROR_MESSAGE.taken, status: 409 };
  }
  if (message.includes("USERNAME_INVALID")) {
    return { error: USERNAME_ERROR_MESSAGE.format, status: 422 };
  }
  if (message.includes("CONSENT_REQUIRED")) {
    return { error: CONSENT_MESSAGE, status: 422 };
  }
  return null;
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json(
      { ok: false, error: "Registration isn't available yet." },
      { status: 500 },
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return bad("Invalid request.", 400);
  }

  const username = normalizeUsername(toStr(payload.username));
  const email = toStr(payload.email).trim();
  // Collapse runs of whitespace: this becomes the public title of the portfolio.
  const name = toStr(payload.name).replace(/\s+/g, " ").trim();
  const password = toStr(payload.password);
  const company = toStr(payload.company); // honeypot (raw, untrimmed)
  const token = toStr(payload.turnstileToken);
  // Strictly `true`: a string, a number or a missing field is not consent.
  const consent = payload.consent === true;

  // 1) Honeypot — pretend success so bots don't retry. No account is created.
  if (company) return NextResponse.json({ ok: true });

  // 1b) Consent. Checked before anything is spent on it (rate limit, CAPTCHA).
  if (!consent) return bad(CONSENT_MESSAGE);

  // 2) Rate limit
  const ip = clientIp(req);
  if (await limiter.limited(ip)) {
    return bad("Too many attempts from this connection. Please try again later.", 429);
  }

  // 3) Server-side validation
  if (!isValidUsernameFormat(username)) return bad(USERNAME_ERROR_MESSAGE.format);
  if (!name || name.length > NAME_MAX || /[\u0000-\u001f\u007f<>]/.test(name)) {
    return bad(`Please enter your name (up to ${NAME_MAX} characters).`);
  }
  if (!email || !isEmail(email)) {
    return bad("Please enter a valid email address.");
  }
  const passwordError = validatePassword(password);
  if (passwordError) return bad(passwordError);

  // 4) Turnstile CAPTCHA
  if (!(await verifyTurnstile(token, ip))) {
    return bad("Captcha verification failed. Please try again.", 400);
  }

  // 5) Username availability — for the message, not for the guarantee.
  const usernameError = await checkUsername(username);
  if (usernameError) {
    return bad(USERNAME_ERROR_MESSAGE[usernameError], usernameError === "format" ? 422 : 409);
  }

  // Create the account. handle_new_user() inserts the profiles row live
  // (status = 'approved', ADR-020) and stamps the consent record from this
  // metadata. The version is the server's, never the client's: the client says
  // "I consent", the server says to which text.
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username, name, consent: true, consent_version: CONSENT_VERSION } },
  });

  if (error) {
    const mapped = fromTriggerError(error.message);
    if (mapped) return bad(mapped.error, mapped.status);
    console.error("[register] signUp failed:", error.message);
    return bad("Could not create your account. Please try again.", 502);
  }

  // With email confirmations enabled in Supabase, signUp returns a user but no
  // session. The account exists, so this is not a failure - but it is a
  // misconfiguration for this product: registration is meant to land the tenant
  // in their own admin immediately (ADR-020). Say so rather than redirecting to
  // an admin panel they cannot open, and log it where the operator will see it.
  if (!data.session) {
    console.error(
      "[register] signUp returned no session: 'Confirm email' is enabled in Supabase Auth. " +
        "Turn it off (Authentication > Providers > Email) so new tenants land in their admin.",
    );
    return NextResponse.json({ ok: true, confirmEmail: true });
  }

  // The username comes from the row the trigger actually wrote, not from the
  // request: handle_new_user() is the authority on it. Falls back to the
  // requested one only if the read fails, so the client never has to guess.
  let created = username;
  if (data.user?.id) {
    const { data: row } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", data.user.id)
      .maybeSingle();
    if (row && typeof row.username === "string" && row.username) created = row.username;
  }

  return NextResponse.json({ ok: true, username: created });
}
