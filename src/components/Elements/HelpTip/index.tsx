"use client";

import { useId, useState } from "react";
import { CircleHelp } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A small "?" that explains a field.
 *
 * Opens on hover, keyboard focus and click/tap, and closes on Escape or blur, so
 * it works without a mouse and on touch screens (where there is no hover). The
 * text is tied to the button with `aria-describedby`, so a screen reader reads it
 * with the control. Keep it to one or two sentences: anything longer belongs in
 * the guide panel on the page. A click only opens it (hover has usually opened it
 * already, and a toggle would close it again); it closes on Escape, blur or mouse leave.
 */
export function HelpTip({
  children,
  label = "More information",
  className,
}: Readonly<{ children: React.ReactNode; label?: string; className?: string }>) {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <span className={cn("relative inline-flex align-middle", className)}>
      <button
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onClick={() => setOpen(true)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-ink-400 transition-colors hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:hover:text-white"
      >
        <CircleHelp size={14} aria-hidden />
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className="absolute left-1/2 top-full z-30 mt-1.5 w-60 -translate-x-1/2 rounded-xl border border-black/10 bg-white p-3 text-xs font-normal normal-case leading-relaxed tracking-normal text-ink-600 shadow-lg dark:border-white/10 dark:bg-ink-800 dark:text-ink-200"
        >
          {children}
        </span>
      )}
    </span>
  );
}
