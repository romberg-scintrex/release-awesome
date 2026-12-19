"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, KeyRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Field } from "@/components/Elements/Field";
import { Turnstile } from "@/components/Elements/Turnstile";
import {
  isEmail,
  isOtpShape,
  normalizeOtp,
  validatePassword,
  maskEmail,
} from "@/lib/auth/credentials";
import { cn, inputClasses } from "@/lib/utils";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

type Step = "email" | "code" | "password";

const buttonClass = cn(
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl",
  "bg-ink-950 text-sm font-medium text-white transition-colors",
  "hover:bg-ink-800 disabled:opacity-60",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
  "dark:bg-white dark:text-ink-950 dark:hover:bg-ink-100",
);

/**
 * Forgot-password in three steps: email -> code -> new password.
 *
 * The code is a one-time password emailed by Supabase. Entering it signs the
 * user in with a recovery session, and that session is what authorises the
 * password change - there is no link to click and nothing to forward.
 */
export function RecoverForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState(""); // honeypot
  const [token, setToken] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const clean = email.trim();
    if (!isEmail(clean)) {
      setError("Please enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: clean, company, turnstileToken: token ?? "" }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Could not send the code. Please try again.");
        return;
      }
      setEmail(clean);
      setStep("code");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function checkCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!isOtpShape(code)) {
      setError("Enter the numeric code from the email.");
      return;
    }
    setBusy(true);
    const { error: err } = await createClient().auth.verifyOtp({
      email,
      token: normalizeOtp(code),
      type: "recovery",
    });
    setBusy(false);
    if (err) {
      setError("That code is wrong or has expired. Check it, or request a new one.");
      return;
    }
    setStep("password");
  }

  async function setNewPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const invalid = validatePassword(password);
    if (invalid) return setError(invalid);
    if (password !== confirm) return setError("The two passwords do not match.");

    setBusy(true);
    const supabase = createClient();
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) {
      setBusy(false);
      setError(err.message);
      return;
    }
    // A reset usually means the old password may be known to someone else, so
    // end every other session. This one stays: it is the user finishing.
    await supabase.auth.signOut({ scope: "others" });
    router.push("/admin");
    router.refresh();
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-8 sm:py-16">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="font-display text-2xl font-semibold tracking-tight">Reset your password</h1>
          <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
            {step === "email" && "We will email you a one-time code."}
            {step === "code" &&
              `If ${maskEmail(email)} has an account, a code is on its way. It expires soon.`}
            {step === "password" && "Code accepted. Choose a new password."}
          </p>
        </div>

        <form
          onSubmit={step === "email" ? sendCode : step === "code" ? checkCode : setNewPassword}
          noValidate
          className="space-y-4 rounded-3xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-ink-900"
        >
          {step === "email" && (
            <>
              <Field label="Email" htmlFor="email" error={null}>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClasses(null)}
                />
              </Field>
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label htmlFor="company">Company</label>
                <input
                  id="company"
                  tabIndex={-1}
                  autoComplete="off"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </div>
              {SITE_KEY && <Turnstile siteKey={SITE_KEY} onToken={setToken} />}
            </>
          )}

          {step === "code" && (
            <Field label="Code" htmlFor="code" error={null}>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className={inputClasses(null)}
              />
            </Field>
          )}

          {step === "password" && (
            <>
              <Field label="New password" htmlFor="password" error={null}>
                <input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClasses(null)}
                />
              </Field>
              <Field label="Repeat new password" htmlFor="confirm" error={null}>
                <input
                  id="confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className={inputClasses(null)}
                />
              </Field>
            </>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-300"
            >
              {error}
            </p>
          )}

          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
            {step === "email" && (busy ? "Sending…" : "Send code")}
            {step === "code" && (busy ? "Checking…" : "Verify code")}
            {step === "password" && (busy ? "Saving…" : "Save new password")}
          </button>

          {step === "code" && (
            <button
              type="button"
              onClick={() => {
                setCode("");
                setError(null);
                setStep("email");
              }}
              className="w-full text-center text-sm text-ink-400 underline-offset-4 hover:underline"
            >
              Use a different email or request a new code
            </button>
          )}

          <p className="text-center text-sm text-ink-400">
            <Link href="/login" className="font-medium text-[rgb(var(--fg))] underline-offset-4 hover:underline">
              Back to sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
