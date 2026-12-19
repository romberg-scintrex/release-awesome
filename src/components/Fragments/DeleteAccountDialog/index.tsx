"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Trash2, TriangleAlert } from "lucide-react";
import { Field } from "@/components/Elements/Field";
import { deleteOwnAccount } from "@/lib/admin/account";
import { normalizeUsername } from "@/lib/username";
import { cn, inputClasses } from "@/lib/utils";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The Danger zone: a "Delete account" button and its confirmation modal.
 *
 * The typed username only enables the button - it is a deliberate-act check.
 * The server re-compares it with the session user's own username, and the
 * action takes no account identifier at all (ADR-023).
 *
 * When the server cannot delete (no service-role key) `available` is false and
 * the button is replaced by a pointer to /contact, never a weaker delete.
 */
export function DeleteAccountDialog({
  username,
  available,
}: Readonly<{ username: string; available: boolean }>) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);

  const matches = normalizeUsername(typed) === normalizeUsername(username);
  const ready = matches && password.length > 0 && !busy;

  function close() {
    if (busy) return;
    setOpen(false);
    setTyped("");
    setPassword("");
    setError(null);
    // Return focus to what opened the dialog.
    queueMicrotask(() => openerRef.current?.focus());
  }

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.querySelector<HTMLElement>("input")?.focus();
  }, [open]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== "Tab") return;
    // Keep focus inside the dialog.
    const nodes = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      const result = await deleteOwnAccount({ confirmUsername: typed, password });
      if (!result.ok) {
        setError(result.error);
        setBusy(false);
        return;
      }
      router.push("/?deleted=1");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <section
      className="space-y-4 rounded-3xl border border-rose-500/40 bg-white p-6 dark:border-rose-400/30 dark:bg-ink-900"
      aria-labelledby="danger-title"
      data-tour="account-delete"
    >
      <h2 id="danger-title" className="font-display text-lg font-semibold text-rose-600 dark:text-rose-400">
        Danger zone
      </h2>
      <p className="text-sm text-ink-400">
        Permanently delete your account, your portfolio and everything you uploaded. This cannot be
        undone.
      </p>

      {available ? (
        <button
          ref={openerRef}
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-rose-500/50 px-4 text-sm font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
        >
          <Trash2 size={16} /> Delete account
        </button>
      ) : (
        <p className="text-sm">
          Self-service deletion isn&apos;t available right now.{" "}
          <Link href="/contact" className="underline">
            Ask the administrator
          </Link>
          .
        </p>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div
            ref={dialogRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descId}
            onKeyDown={onKeyDown}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl dark:bg-ink-900"
          >
            <h3 id={titleId} className="flex items-center gap-2 font-display text-lg font-semibold">
              <TriangleAlert size={18} className="text-rose-600" /> Delete your account?
            </h3>
            <div id={descId} className="mt-3 space-y-2 text-sm text-ink-500 dark:text-ink-300">
              <p>
                This permanently destroys your account, your portfolio at{" "}
                <span className="font-mono">/{username}</span>, all your projects, posts,
                testimonials, tools and About content, and every file you uploaded. It cannot be
                undone.
              </p>
              <p>
                The address <span className="font-mono">/{username}</span> becomes available to
                anyone. Backups kept by our provider and emails already delivered are not recalled.
                See the{" "}
                <Link href="/privacy" className="underline">
                  privacy notice
                </Link>
                , or{" "}
                <Link href="/contact" className="underline">
                  contact the administrator
                </Link>{" "}
                instead.
              </p>
            </div>

            <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
              <Field label={`Type ${username} to confirm`} htmlFor="del-username" error={null}>
                <input
                  id="del-username"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  className={inputClasses(null)}
                />
              </Field>
              <Field label="Your current password" htmlFor="del-password" error={null}>
                <input
                  id="del-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClasses(null)}
                />
              </Field>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-300"
                >
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={close}
                  disabled={busy}
                  className="h-10 rounded-xl px-4 text-sm font-medium hover:bg-black/5 dark:hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!ready}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-medium text-white",
                    "hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50",
                  )}
                >
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                  Delete my account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
