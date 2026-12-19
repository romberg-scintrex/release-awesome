import { redirect } from "next/navigation";
import { requireOwnProfile } from "@/lib/admin/session";
import { adminPath, subPathFromSegments } from "@/lib/admin/paths";

export const dynamic = "force-dynamic";

/**
 * Old `/admin/projects/...` bookmarks. Sends the signed-in user to the same
 * sub-page of their own panel. The sub-path is data in the URL, so it is only
 * ever appended under the session user's own `/:username/admin` - it can never
 * select whose panel opens.
 */
export default async function LegacyAdminPath({
  params,
}: {
  params: Promise<{ rest: string[] }>;
}) {
  const { rest } = await params;
  const own = await requireOwnProfile();
  if (!own) redirect("/login");

  // Untrusted segments: `.`/`..` are dropped and the rest re-encoded, so a crafted
  // URL cannot change the target's shape (see subPathFromSegments).
  const sub = subPathFromSegments(rest);
  redirect(adminPath(own.username, sub));
}
