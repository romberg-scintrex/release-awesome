import type { Metadata } from "next";
import Link from "next/link";
import { PlatformPage } from "@/components/Layouts/PlatformPage";
import { DraftNotice } from "@/components/Layouts/PlatformPage/DraftNotice";
import { LEGAL_UPDATED } from "@/lib/legal";
import { PLATFORM } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Terms of use",
  description: `Terms of use for ${PLATFORM.name}.`,
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <PlatformPage>
      <article className="mx-auto max-w-2xl pt-8 text-sm leading-relaxed text-ink-600 dark:text-ink-200">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white">
          Terms of use
        </h1>
        <p className="mt-2 text-ink-400">Last updated {LEGAL_UPDATED}</p>
        <div className="mt-8" />
        <DraftNotice />

        <h2 className="mt-8 font-display text-lg font-semibold text-ink-900 dark:text-white">1. The service</h2>
        <p className="mt-2">
          {PLATFORM.name} lets anyone register, pick a username, and publish a
          portfolio at that address, managed from an admin panel that only that
          account can open. Portfolios are published as soon as they are saved;
          they are not reviewed in advance.
        </p>

        <h2 className="mt-8 font-display text-lg font-semibold text-ink-900 dark:text-white">2. Your account</h2>
        <p className="mt-2">
          You are responsible for the content you publish and for keeping your
          sign-in details to yourself. Do not register a username to impersonate
          another person or organisation, and do not publish content you have no
          right to publish.
        </p>

        <h2 className="mt-8 font-display text-lg font-semibold text-ink-900 dark:text-white">3. Removal</h2>
        <p className="mt-2">
          The administrator may suspend a portfolio that breaks these terms or
          that is reported as harmful or incorrect. If you believe data on the
          platform is wrong or should not be shown, tell the administrator
          through the <Link href="/contact" className="underline">contact page</Link>.
        </p>

        <h2 className="mt-8 font-display text-lg font-semibold text-ink-900 dark:text-white">4. Availability</h2>
        <p className="mt-2">
          The service is provided as it is, without a promise that it will be
          uninterrupted or error-free.
        </p>

        <h2 className="mt-8 font-display text-lg font-semibold text-ink-900 dark:text-white">5. Changes</h2>
        <p className="mt-2">
          These terms may change. The date above shows when they last did.
        </p>
      </article>
    </PlatformPage>
  );
}
