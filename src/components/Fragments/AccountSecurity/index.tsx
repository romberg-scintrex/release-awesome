"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, KeyRound, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Field } from "@/components/Elements/Field";
import {
  isEmail,
  isOtpShape,
  normalizeOtp,
  validatePassword,
  maskEmail,
} from "@/lib/auth/credentials";
import { cn, inputClasses } from "@/lib/utils";

const buttonClass = cn(
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4",
  "bg-ink-950 text-sm font-medium text-white transition-colors",
  "hover:bg-ink-800 disabled:opacity-60",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
  "dark:bg-white dark:text-ink-950 dark:hover:bg-ink-100",
);
const cardClass =
  "space-y-4 rounded-3xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-ink-900";

function Alert({ kind, children }: Readonly<{ kind: "error" | "ok"; children: React.ReactNode }>) {
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "rounded-xl border px-3 py-2 text-sm",
        kind === "error"
          ? "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300"
          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      )}
    >
      {children}
    </p>
  );
}

/**
 * Change password. A one-time code is emailed to the CURRENT address first
 * (`reauthenticate`), and the new password is only accepted together with it.
 * A stolen session cookie alone is therefore not enough to take the account.
 *
 * That guarantee is enforced by Supabase, not here: the project setting
 * "Secure password change" must be ON, or the nonce is optional. See
 * supabase/email-templates/README.md.
 */
export function ChangePassword({ email }: Readonly<{ email: string }>) {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function sendCode() {
    setError(null);
    setBusy(true);
    const { error: err } = await createClient().auth.reauthenticate();
    setBusy(false);
    if (err) return setError(err.message);
    setSent(true);
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!isOtpShape(code)) return setError("Enter the numeric code from the email.");
    const invalid = validatePassword(password);
    if (invalid) return setError(invalid);
    if (password !== confirm) return setError("The two passwords do not match.");

    setBusy(true);
    const supabase = createClient();
    const { error: err } = await supabase.auth.updateUser({
      password,
      nonce: normalizeOtp(code),
    });
    if (err) {
      setBusy(false);
      setError("That code is wrong or has expired, or the password was refused. " + err.message);
      return;
    }
    await supabase.auth.signOut({ scope: "others" });
    setBusy(false);
    setSent(false);
    setCode("");
    setPassword("");
    setConfirm("");
    setDone(true);
  }

  return (
    <section className={cardClass} aria-labelledby="pw-title" data-tour="account-password">
      <h2 id="pw-title" className="font-display text-lg font-semibold">
        Password
      </h2>
      {done && <Alert kind="ok">Password changed. Your other sessions were signed out.</Alert>}
      {!sent ? (
        <>
          <p className="text-sm text-ink-400">
            To change it we first email a code to {maskEmail(email)}.
          </p>
          <button type="button" onClick={sendCode} disabled={busy} className={buttonClass}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
            Send code
          </button>
        </>
      ) : (
        <form onSubmit={save} noValidate className="space-y-4">
          <Field label="Code from email" htmlFor="pw-code" error={null}>
            <input
              id="pw-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={inputClasses(null)}
            />
          </Field>
          <Field label="New password" htmlFor="pw-new" error={null}>
            <input
              id="pw-new"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClasses(null)}
            />
          </Field>
          <Field label="Repeat new password" htmlFor="pw-confirm" error={null}>
            <input
              id="pw-confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={inputClasses(null)}
            />
          </Field>
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy && <Loader2 size={16} className="animate-spin" />}
            Change password
          </button>
        </form>
      )}
      {error && <Alert kind="error">{error}</Alert>}
    </section>
  );
}

/**
 * Change email. Supabase mails a code to the NEW address and, with "Secure
 * email change" on, to the current one too; the change completes only when
 * every required code is entered. One field handles both: each code is tried
 * against the new address, then the current one, and afterwards the user is
 * asked for the other code if the change is still pending.
 *
 * This address also receives the contact-form mail, so a wrong one silently
 * redirects visitors' messages.
 */
export function ChangeEmail({ email }: Readonly<{ email: string }>) {
  const router = useRouter();
  const [next, setNext] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function request(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const clean = next.trim();
    if (!isEmail(clean)) return setError("Please enter a valid email address.");
    if (clean.toLowerCase() === email.toLowerCase()) {
      return setError("That is already your email address.");
    }
    setBusy(true);
    const { error: err } = await createClient().auth.updateUser({ email: clean });
    setBusy(false);
    if (err) return setError(err.message);
    setPending(clean);
    setInfo(`Codes were sent. Check ${maskEmail(clean)} and ${maskEmail(email)}.`);
  }

  async function confirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pending) return;
    setError(null);
    if (!isOtpShape(code)) return setError("Enter the numeric code from the email.");

    setBusy(true);
    const supabase = createClient();
    const token = normalizeOtp(code);
    let { error: err } = await supabase.auth.verifyOtp({ email: pending, token, type: "email_change" });
    if (err) {
      ({ error: err } = await supabase.auth.verifyOtp({ email, token, type: "email_change" }));
    }
    if (err) {
      setBusy(false);
      return setError("That code is wrong or has expired.");
    }

    const { data } = await supabase.auth.getUser();
    setBusy(false);
    setCode("");
    if (data.user?.new_email) {
      setInfo("First code accepted. Now enter the code sent to the other address.");
      return;
    }
    setPending(null);
    setNext("");
    setInfo(`Email changed to ${data.user?.email ?? pending}.`);
    router.refresh();
  }

  return (
    <section className={cardClass} aria-labelledby="em-title" data-tour="account-email">
      <h2 id="em-title" className="font-display text-lg font-semibold">
        Email
      </h2>
      <p className="text-sm text-ink-400">
        Current: <span className="font-medium text-[rgb(var(--fg))]">{email}</span>. Contact-form
        messages are delivered here.
      </p>
      {!pending ? (
        <form onSubmit={request} noValidate className="space-y-4">
          <Field label="New email" htmlFor="em-new" error={null}>
            <input
              id="em-new"
              type="email"
              autoComplete="email"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              className={inputClasses(null)}
            />
          </Field>
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
            Send codes
          </button>
        </form>
      ) : (
        <form onSubmit={confirm} noValidate className="space-y-4">
          <Field label="Code from email" htmlFor="em-code" error={null}>
            <input
              id="em-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={inputClasses(null)}
            />
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" disabled={busy} className={buttonClass}>
              {busy && <Loader2 size={16} className="animate-spin" />}
              Confirm
            </button>
            <button
              type="button"
              onClick={() => {
                setPending(null);
                setInfo(null);
                setError(null);
              }}
              className="text-sm text-ink-400 underline-offset-4 hover:underline"
            >
              Start over
            </button>
          </div>
        </form>
      )}
      {info && <Alert kind="ok">{info}</Alert>}
      {error && <Alert kind="error">{error}</Alert>}
    </section>
  );
}
