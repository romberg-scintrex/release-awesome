import Link from "next/link";
import { CircleSlash } from "lucide-react";

/**
 * Shown in the admin shell only when the platform operator has suspended this
 * portfolio. Everyone else is live the moment they register (ADR-020), so there
 * is no "awaiting review" state to announce.
 *
 * It does not block the CMS: a suspended tenant keeps their content and can
 * still edit it, so a takedown is reversible.
 */
export function SuspendedNotice({ username }: Readonly<{ username: string }>) {
  return (
    <div
      role="status"
      className="mb-6 rounded-2xl border border-rose-500/40 bg-rose-500/5 p-4 dark:border-rose-400/30"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0 text-rose-600 dark:text-rose-400">
          <CircleSlash size={18} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium">Your portfolio is suspended</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-500 dark:text-ink-300">
            You can still sign in and edit your content, but{" "}
            <span className="font-mono">/{username}</span> is not being served
            publicly. If you think this is a mistake, contact the administrator.
          </p>
          <Link
            href="/contact"
            className="mt-2 inline-block text-sm font-medium underline-offset-4 hover:underline"
          >
            Contact the administrator
          </Link>
        </div>
      </div>
    </div>
  );
}
