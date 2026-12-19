import { redirect } from "next/navigation";
import { requireOwnProfile } from "@/lib/admin/session";
import { adminPath } from "@/lib/admin/paths";

export const dynamic = "force-dynamic";

/**
 * `/admin` is no longer a panel: the CMS lives at `/:username/admin` (ADR-021).
 * This is the stable entry point - bookmarks, the post-sign-in default and the
 * registration redirect all land here and are sent to the signed-in user's own
 * panel. The proxy has already required a session; a missing profile falls back
 * to sign-in rather than guessing a username.
 */
export default async function AdminEntry() {
  const own = await requireOwnProfile();
  redirect(own ? adminPath(own.username) : "/login");
}
