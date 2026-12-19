import { LEGAL_REVIEWED } from "@/lib/legal";

/** Shown on legal pages until the operator has reviewed and replaced the text. */
export function DraftNotice() {
  if (LEGAL_REVIEWED) return null;
  return (
    <p
      role="note"
      className="mb-8 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200"
    >
      Draft: this text has not yet been reviewed by the platform operator or by
      legal counsel and may change.
    </p>
  );
}
