import Link from "next/link";

/**
 * The registration consent. Unticked by default; the form keeps submit disabled
 * until it is ticked, and the database refuses a signup without it regardless
 * (handle_new_user raises CONSENT_REQUIRED), so this is the readable half of an
 * enforcement that does not depend on it.
 *
 * Links come from the same routes as the platform footer. The wording says what
 * the operator asked it to say and no more: it does not claim compliance with any
 * named law, and it promises no response time.
 */
export function ConsentCheckbox({
  checked,
  onChange,
  error,
}: Readonly<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string | null;
}>) {
  const link = "font-medium underline underline-offset-4 hover:no-underline";
  return (
    <div>
      <label htmlFor="consent" className="flex cursor-pointer items-start gap-3">
        <input
          id="consent"
          name="consent"
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "consent-error" : undefined}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-black/30 accent-[rgb(var(--accent))]"
        />
        <span className="text-xs leading-relaxed text-ink-500 dark:text-ink-300">
          I agree to the{" "}
          <Link href="/terms" target="_blank" className={link}>
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" target="_blank" className={link}>
            Privacy notice
          </Link>
          . I understand that the privacy of my account is protected in line with
          the rules that apply, and that if any of my data is incorrect I can
          report it promptly to the system administrator through{" "}
          <Link href="/contact" target="_blank" className={link}>
            Contact
          </Link>
          .
        </span>
      </label>
      {error && (
        <p id="consent-error" role="alert" className="mt-1.5 text-xs text-rose-500">
          {error}
        </p>
      )}
    </div>
  );
}
