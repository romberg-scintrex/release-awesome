import type { Metadata } from "next";
import Link from "next/link";
import { PlatformPage } from "@/components/Layouts/PlatformPage";
import { RELEASES, releaseHeading } from "@/lib/releases";

export const metadata: Metadata = {
  title: "Releases",
  description: "What has shipped to production, newest first.",
  alternates: { canonical: "/releases" },
};

export default function ReleasesPage() {
  return (
    <PlatformPage>
      <div className="mx-auto max-w-2xl pt-8">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Releases</h1>
        <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">Changes that are live in production.</p>
        <ul className="mt-8 divide-y divide-black/10 dark:divide-white/10">
          {RELEASES.map((r) => (
            <li key={r.version} className="py-4">
              <Link href={`/releases/tag/${r.version}`} className="font-medium underline-offset-4 hover:underline">
                {releaseHeading(r)}
              </Link>
              <p className="mt-1 text-sm text-ink-500 dark:text-ink-300">{r.title}</p>
            </li>
          ))}
        </ul>
      </div>
    </PlatformPage>
  );
}
