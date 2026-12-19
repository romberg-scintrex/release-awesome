import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PlatformPage } from "@/components/Layouts/PlatformPage";
import { RELEASES, getRelease, releaseHeading } from "@/lib/releases";

type Props = { params: Promise<{ version: string }> };

// Only tags in the release log exist; anything else is a 404, not a render.
export const dynamicParams = false;

export function generateStaticParams() {
  return RELEASES.map((r) => ({ version: r.version }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { version } = await params;
  const release = getRelease(version);
  if (!release) return {};
  return {
    title: releaseHeading(release),
    description: release.title,
    alternates: { canonical: `/releases/tag/${release.version}` },
  };
}

export default async function ReleasePage({ params }: Props) {
  const { version } = await params;
  const release = getRelease(version);
  if (!release) notFound();

  return (
    <PlatformPage>
      <article className="mx-auto max-w-2xl pt-8">
        <Link href="/releases" className="text-sm text-ink-500 underline-offset-4 hover:underline dark:text-ink-300">
          ← All releases
        </Link>
        <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight">{releaseHeading(release)}</h1>
        <p className="mt-2 text-ink-500 dark:text-ink-300">{release.title}</p>
        <ul className="mt-6 list-disc space-y-2 pl-5 text-sm leading-relaxed">
          {release.changes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </article>
    </PlatformPage>
  );
}
