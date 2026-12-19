import type { Metadata } from "next";
import Link from "next/link";
import { PlatformPage } from "@/components/Layouts/PlatformPage";
import { DraftNotice } from "@/components/Layouts/PlatformPage/DraftNotice";
import { LEGAL_UPDATED } from "@/lib/legal";
import { PLATFORM } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Privacy",
  description: `How ${PLATFORM.name} handles account and portfolio data.`,
  alternates: { canonical: "/privacy" },
};

/**
 * Describes only what the platform does today. Account deletion, password
 * reset and similar are not built yet, so nothing here promises them; add them
 * to this text in the same branch that ships the feature.
 */
export default function PrivacyPage() {
  return (
    <PlatformPage>
      <article className="mx-auto max-w-2xl pt-8 text-sm leading-relaxed text-ink-600 dark:text-ink-200">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white">
          Privacy
        </h1>
        <p className="mt-2 text-ink-400">Last updated {LEGAL_UPDATED}</p>
        <div className="mt-8" />
        <DraftNotice />

        <h2 className="mt-8 font-display text-lg font-semibold text-ink-900 dark:text-white">What we hold</h2>
        <p className="mt-2">
          When you register we hold your email address, your username and your
          sign-in credentials, together with the date you accepted these terms
          and which version of them you accepted. Everything you add in your admin panel (profile,
          projects, posts and images) is held so that your portfolio can be shown.
        </p>

        <h2 className="mt-8 font-display text-lg font-semibold text-ink-900 dark:text-white">What is public</h2>
        <p className="mt-2">
          Your portfolio content is public at your username&apos;s address. Your
          sign-in email is not shown on it. Messages sent through a portfolio&apos;s
          contact form are delivered to that portfolio&apos;s owner by email.
        </p>

        <h2 className="mt-8 font-display text-lg font-semibold text-ink-900 dark:text-white">Protection of your account</h2>
        <p className="mt-2">
          Your account data is protected by access controls so that only you can
          open and change your own admin panel, and we aim to protect it in line
          with the rules that apply.
        </p>

        <h2 className="mt-8 font-display text-lg font-semibold text-ink-900 dark:text-white">Incorrect data and requests</h2>
        <p className="mt-2">
          If data about you is wrong, or you have a privacy request, contact the
          system administrator promptly through the{" "}
          <Link href="/contact" className="underline">contact page</Link>. We do
          not promise a response time.
        </p>

        <h2 className="mt-8 font-display text-lg font-semibold text-ink-900 dark:text-white">Changes</h2>
        <p className="mt-2">This text may change. The date above shows when it last did.</p>
      </article>
    </PlatformPage>
  );
}
