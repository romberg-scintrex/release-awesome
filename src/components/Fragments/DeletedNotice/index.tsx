"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

function Inner() {
  const deleted = useSearchParams().get("deleted") === "1";
  if (!deleted) return null;
  return (
    <p
      role="status"
      className="mx-auto mb-4 max-w-xl rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-center text-sm text-emerald-700 dark:text-emerald-300"
    >
      Your account and everything you uploaded have been permanently deleted.
    </p>
  );
}

/** One line on `/` after self-deletion. A client island so the home page stays static. */
export function DeletedNotice() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
