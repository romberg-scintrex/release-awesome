import type { ReactNode } from "react";
import { PlatformFooter } from "../PlatformFooter";

/**
 * One-screen frame for every platform route.
 *
 * The frame is exactly the viewport tall (`100dvh`, so mobile browser chrome
 * does not push the footer off screen): optional top chrome, a main area, and
 * the footer pinned below it. The footer is therefore visible without scrolling
 * on `/`, `/login`, `/register`, `/terms`, `/privacy`, `/contact` and
 * `/releases`. Content taller than the space left scrolls **inside the main
 * area**, not the page, so a long legal text never pushes the footer away.
 *
 * `main` is a flex column so a short page (sign-in, registration) can use
 * `flex-1` to centre itself in the remaining space instead of guessing at
 * `min-h-screen`, which would overflow by the footer's height.
 */
export function PlatformShell({
  top,
  children,
}: Readonly<{ top?: ReactNode; children: ReactNode }>) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      {top}
      <main className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        {children}
      </main>
      <PlatformFooter />
    </div>
  );
}
