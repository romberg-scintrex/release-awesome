import { notFound } from "next/navigation";
import { requireOwnProfile } from "@/lib/admin/session";
import { DeleteAccountDialog } from "@/components/Fragments/DeleteAccountDialog";
import { ChangeEmail, ChangePassword } from "@/components/Fragments/AccountSecurity";

export const dynamic = "force-dynamic";

/**
 * Sign-in credentials. Takes no username: the account shown is the session's,
 * never the URL's (ADR-021). The layout has already redirected a mismatch.
 */
export default async function AdminAccount() {
  const own = await requireOwnProfile();
  if (!own?.email) notFound();

  return (
    <div>
      <header>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Account</h1>
        <p className="mt-1 text-sm text-ink-400">
          Changing your password or email needs a one-time code sent to your inbox.
        </p>
      </header>
      <div className="mt-6 grid max-w-xl gap-6">
        <ChangePassword email={own.email} />
        <ChangeEmail email={own.email} />
        <DeleteAccountDialog
          username={own.username}
          available={Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)}
        />
      </div>
    </div>
  );
}
