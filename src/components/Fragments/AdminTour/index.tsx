"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { CircleHelp } from "lucide-react";
import "driver.js/dist/driver.css";
import type { Driver } from "driver.js";
import { parseAdminPath } from "@/lib/admin/paths";
import { tourForPath, tourSteps } from "@/lib/admin/tours";

const seenKey = (username: string) => `admin-tour-seen:${username}`;

function hasSeen(username: string): boolean {
  try {
    return window.localStorage.getItem(seenKey(username)) !== null;
  } catch {
    return true; // storage blocked: never auto-open, the button still works
  }
}

function markSeen(username: string) {
  try {
    window.localStorage.setItem(seenKey(username), "1");
  } catch {
    /* ignore */
  }
}

/**
 * The "Guide" button and the first-run tour (driver.js).
 *
 * Pressing Guide replays the tour for the page you are on. The dashboard tour
 * also opens once, the first time a signed-in owner lands there, and never again
 * once it has been finished or closed (remembered per username in this browser).
 *
 * Step copy is static, trusted text from lib/admin/tours.ts: driver.js renders a
 * description as HTML, so nothing user-supplied may ever be put into a step.
 */
export function AdminTour({ username }: Readonly<{ username: string }>) {
  const pathname = usePathname();
  const driverRef = useRef<Driver | null>(null);

  const start = useCallback(async () => {
    driverRef.current?.destroy();

    const steps = tourSteps(tourForPath(pathname))
      // A step whose element is not on this page (an empty list has no row) is skipped.
      .filter((s) => !s.target || document.querySelector(`[data-tour="${s.target}"]`))
      .map((s) => ({
        element: s.target ? `[data-tour="${s.target}"]` : undefined,
        popover: { title: s.title, description: s.description },
      }));
    if (steps.length === 0) return;

    const { driver } = await import("driver.js");
    const d = driver({
      showProgress: true,
      allowClose: true,
      smoothScroll: true,
      stagePadding: 6,
      overlayOpacity: 0.55,
      popoverClass: "admin-tour",
      nextBtnText: "Next",
      prevBtnText: "Back",
      doneBtnText: "Done",
      steps,
      onDestroyed: () => markSeen(username),
    });
    driverRef.current = d;
    d.drive();
  }, [pathname, username]);

  // First run, dashboard only.
  useEffect(() => {
    const isDashboard = parseAdminPath(pathname)?.sub === "";
    if (!isDashboard || hasSeen(username)) return;
    const t = window.setTimeout(() => void start(), 600);
    return () => window.clearTimeout(t);
  }, [pathname, username, start]);

  // Leaving the page ends the tour; its target elements are gone.
  useEffect(() => {
    return () => {
      driverRef.current?.destroy();
      driverRef.current = null;
    };
  }, [pathname]);

  return (
    <button
      type="button"
      onClick={() => void start()}
      data-tour="help"
      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-ink-500 transition-colors hover:bg-black/[0.04] hover:text-ink-950 dark:text-ink-300 dark:hover:bg-white/5 dark:hover:text-white"
    >
      <CircleHelp size={16} />
      Guide
    </button>
  );
}
