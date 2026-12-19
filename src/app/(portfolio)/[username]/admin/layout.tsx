import { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink, LogOut } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { NavbarAdmin } from "@/components/Layouts/AdminNavbar";
import { requireOwnProfile } from "@/lib/admin/session";
import { decideAdminAccess } from "@/lib/admin/guard";
import { adminPath } from "@/lib/admin/paths";
import { SuspendedNotice } from "@/components/Fragments/SuspendedNotice";
import { AdminTour } from "@/components/Fragments/AdminTour";
import { ConsentGate } from "@/components/Fragments/ConsentGate";
import { needsConsent } from "@/lib/consent";
import { signOut } from "@/app/admin/action";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

/**
 * The CMS shell for `/:username/admin/*` (ADR-021).
 *
 * Three layers keep one tenant out of another's panel: the proxy needs *a*
 * session; this layout needs the session to be the owner of the username in the
 * URL, and redirects everyone else to their own panel; and every query below
 * scopes by the session user, never by the URL. The URL is an address, not
 * authority.
 */
export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ username: string }>;
}) {
  if (!isSupabaseConfigured) {
    return <SetupNotice />;
  }

  const { username } = await params;
  const access = decideAdminAccess(username, await requireOwnProfile());

  if (access.kind === "signin") redirect("/login");
  if (access.kind === "redirect") redirect(access.to);

  const { own } = access;

  // Terms not accepted (or changed): nothing else is rendered. The page below is
  // never mounted, so none of its content or controls is reachable from the UI;
  // see ADR-022 for what this does and does not guard.
  if (needsConsent(own)) {
    return (
      <div className="min-h-screen bg-[rgb(var(--bg))]">
        <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8">
          <div className="flex items-center justify-between gap-4">
            <p className="truncate text-xs text-ink-400">{own.email}</p>
            <form action={signOut}>
              <button
                type="submit"
                className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-ink-500 hover:bg-rose-500/10 hover:text-rose-500 dark:text-ink-300"
              >
                <LogOut size={16} />
                Sign out
              </button>
            </form>
          </div>
          <ConsentGate
            username={own.username}
            existing={own.consentVersion !== null}
            canDelete={Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[rgb(var(--bg))]">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 lg:flex-row lg:px-8">
        <aside className="lg:w-60 lg:shrink-0">
          <div className="lg:sticky lg:top-8">
            <Link href={adminPath(own.username)} className="flex items-center gap-2.5 px-2.5">
              <span className="font-display text-lg font-semibold text-ink-950 dark:text-white">
                Admin Logo
              </span>
            </Link>

            <NavbarAdmin username={own.username} />

            <div className="mt-6 space-y-1 border-t border-black/10 pt-4 dark:border-white/10">
              <p className="truncate px-2.5 text-xs text-ink-400 dark:text-ink-400">
                {own.email}
              </p>
              
              <AdminTour username={own.username} />

              <Link
                href={`/${own.username}`}
                data-tour="view-site"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-ink-500 transition-colors hover:bg-black/[0.04] hover:text-ink-950 dark:text-ink-300 dark:hover:bg-white/5 dark:hover:text-white"
              >
                <ExternalLink size={16} />
                View site
              </Link>

              <form action={signOut}>
                <button
                  type="submit"
                  data-tour="sign-out"
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-ink-500 transition-colors hover:bg-rose-500/10 hover:text-rose-500 dark:text-ink-300 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                >
                  <LogOut size={16} />
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          {own.status === "suspended" && <SuspendedNotice username={own.username} />}
          {children}
        </main>
      </div>
    </div>
  );
}


function SetupNotice() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[rgb(var(--bg))] px-4">
      <div className="w-full max-w-lg rounded-3xl border border-black/10 bg-white p-8 dark:border-white/10 dark:bg-ink-900">
        <h1 className="font-display text-2xl font-semibold">Admin isn&apos;t configured yet</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-500 dark:text-ink-300">
          Add your Supabase credentials to <code className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">.env.local</code> to
          enable the admin panel. The public site keeps working on seed data
          until then.
        </p>
        <ol className="mt-5 space-y-2 text-sm text-ink-600 dark:text-ink-200">
          <li>1. Create a project at supabase.com</li>
          <li>2. Run <code className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">supabase/migrations/0001_init.sql</code> and <code className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">supabase/seed.sql</code></li>
          <li>3. Copy <code className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">.env.local.example</code> → <code className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">.env.local</code> and fill the keys</li>
          <li>4. Create your admin user in Supabase → Authentication</li>
        </ol>
        <p className="mt-5 text-sm text-ink-500 dark:text-ink-300">
          Full walkthrough in <code className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">README.md</code>.
        </p>
      </div>
    </div>
  );
}
