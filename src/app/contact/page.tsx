import type { Metadata } from "next";
import { ContactForm } from "@/components/Fragments/ContactForm";
import { PlatformPage } from "@/components/Layouts/PlatformPage";
import { PLATFORM } from "@/lib/utils";

// Reads env at request time: a prerendered page would freeze the mailbox check
// at whatever the build environment had.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact",
  description: `Contact the ${PLATFORM.name} administrator: report incorrect data, make a privacy request, or ask anything else.`,
  alternates: { canonical: "/contact" },
};

/**
 * Platform contact page: reaches the operator, not any portfolio owner. The
 * form is rendered without a username, which /api/contact routes to
 * CONTACT_TO_EMAIL. It is unavailable - rather than a form that cannot work -
 * when the operator inbox or sender domain is not configured.
 */
export default function ContactPage() {
  const available = Boolean(
    process.env.CONTACT_TO_EMAIL && process.env.CONTACT_FROM_EMAIL && process.env.RESEND_API_KEY,
  );

  return (
    <PlatformPage>
      <div className="mx-auto max-w-xl pt-8">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Contact the administrator</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-500 dark:text-ink-300">
          Use this form to report data that is incorrect or that should not be
          published, to make a privacy request, or for anything else about the
          platform. To reach the owner of a specific portfolio, use the contact
          page on that portfolio instead.
        </p>
        <div className="mt-8">
          {available ? (
            <ContactForm />
          ) : (
            <div className="rounded-3xl border border-black/10 bg-white p-6 text-center dark:border-white/10 dark:bg-ink-900">
              <h2 className="font-display text-lg font-semibold">Contact isn&apos;t available yet</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-500 dark:text-ink-300">
                This deployment has no mailbox configured to receive messages.
              </p>
            </div>
          )}
        </div>
      </div>
    </PlatformPage>
  );
}
