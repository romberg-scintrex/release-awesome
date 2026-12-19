import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import type { Checklist } from "@/lib/admin/checklist";
import { adminPath } from "@/lib/admin/paths";
import { cn } from "@/lib/utils";

/**
 * "Get your portfolio ready": shown on the dashboard until every item is done,
 * then not at all. Server-rendered; the links are built from the owner's own
 * username by the caller's `adminPath`, never from the URL.
 */
export function FirstRunChecklist({
  username,
  checklist,
}: Readonly<{ username: string; checklist: Checklist }>) {
  if (checklist.complete) return null;
  const total = checklist.items.length;

  return (
    <section
      aria-labelledby="checklist-title"
      data-tour="checklist"
      className="mt-8 rounded-2xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-ink-900"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="checklist-title" className="font-display text-lg font-semibold">
          Get your portfolio ready
        </h2>
        <p className="text-xs text-ink-400">
          {checklist.doneCount} of {total} done
        </p>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={checklist.doneCount}
        aria-label="Setup progress"
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/5 dark:bg-white/10"
      >
        <div
          className="h-full rounded-full bg-[rgb(var(--accent))] transition-all"
          style={{ width: `${(checklist.doneCount / total) * 100}%` }}
        />
      </div>

      <ul className="mt-4 divide-y divide-black/5 dark:divide-white/10">
        {checklist.items.map((item) => (
          <li key={item.id} className="flex items-start gap-3 py-3">
            {item.done ? (
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-500" aria-label="Done" />
            ) : (
              <Circle size={18} className="mt-0.5 shrink-0 text-ink-300" aria-label="To do" />
            )}
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm font-medium", item.done && "text-ink-400 line-through")}>
                {item.label}
              </p>
              {!item.done && <p className="mt-0.5 text-xs text-ink-400">{item.hint}</p>}
            </div>
            {!item.done && (
              <Link
                href={adminPath(username, item.sub)}
                className="shrink-0 rounded-lg border border-black/10 px-3 py-1.5 text-xs font-medium hover:bg-black/[0.04] dark:border-white/10 dark:hover:bg-white/5"
              >
                Do this
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
