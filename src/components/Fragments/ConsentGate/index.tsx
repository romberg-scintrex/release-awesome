"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, ShieldCheck } from "lucide-react";
import { ConsentCheckbox } from "@/components/Fragments/ConsentCheckbox";
import { DeleteAccountDialog } from "@/components/Fragments/DeleteAccountDialog";
import { acceptConsent } from "@/lib/admin/account";
import { cn } from "@/lib/utils";

/**
 * The blocking prompt shown in place of the admin panel while the account has
 * not accepted the current terms (ADR-022). It is the whole page: until the box
 * is ticked and accepted, the only things offered are accepting, deleting the
 * account, contacting the administrator, and (in the layout) signing out.
 *
 * `existing` distinguishes an account that has never consented from one whose
 * terms changed, purely for the sentence shown.
 */
export function ConsentGate({
  username,
  existing,
  canDelete,
}: Readonly<{ username: string; existing: boolean; canDelete: boolean }>) {
  const router = useRouter();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    if (!accepted) return;
    setBusy(true);
    setError(null);
    try {
      const result = await acceptConsent(true);
      if (!result.ok) {
        setError(result.error);
        setBusy(false);
        return;
      }
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-lg space-y-6">
      <section
        aria-labelledby="consent-title"
        className="space-y-4 rounded-3xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-ink-900"
      >
        <h1 id="consent-title" className="flex items-center gap-2 font-display text-xl font-semibold">
          <ShieldCheck size={20} /> Please review our Terms and Privacy notice
        </h1>
        <p className="text-sm text-ink-500 dark:text-ink-300">
          {existing
            ? "Our Terms and Privacy notice have changed since you last accepted them."
            : "Your account was created before we recorded acceptance of our Terms and Privacy notice."}{" "}
          To keep using the admin panel for <span className="font-mono">/{username}</span>, please
          read them and accept below. Until then your portfolio stays as it is.
        </p>
        <ConsentCheckbox checked={accepted} onChange={setAccepted} />
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-300"
          >
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={accept}
          disabled={!accepted || busy}
          className={cn(
            "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium",
            "bg-ink-950 text-white hover:bg-ink-800 disabled:opacity-50",
            "dark:bg-white dark:text-ink-950 dark:hover:bg-ink-100",
          )}
        >
          {busy && <Loader2 size={16} className="animate-spin" />}
          Accept and continue
        </button>
        <p className="text-xs text-ink-400">
          Questions, or something about your data is wrong?{" "}
          <Link href="/contact" className="underline">
            Contact the administrator
          </Link>
          .
        </p>
      </section>

      <DeleteAccountDialog username={username} available={canDelete} />
    </div>
  );
}
