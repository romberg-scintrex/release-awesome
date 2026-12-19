import Link from "next/link";
import type { ReactNode } from "react";
import { PLATFORM } from "@/lib/utils";

/**
 * Shell for platform pages: a header and the content. The footer is added once
 * by SiteFrame (see `footerKind` in src/lib/routes.ts), not per page, so a page
 * that forgets it cannot ship without the Terms and Privacy links.
 */
export function PlatformPage({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <header className="container py-4 sm:py-6">
        <Link href="/" className="font-display text-lg font-semibold tracking-tight">
          {PLATFORM.name}
        </Link>
      </header>
      <div className="container pb-20">{children}</div>
    </>
  );
}
