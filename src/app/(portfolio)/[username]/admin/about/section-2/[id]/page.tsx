import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { AboutEntryForm } from "@/components/Fragments/AboutEntryForm";
import { getAboutEntryById } from "@/lib/admin/queries";
import { adminPath } from "@/lib/admin/paths";

export const dynamic = "force-dynamic";

export default async function EditAboutEntryPage({
  params,
}: {
  params: Promise<{ username: string; id: string }>;
}) {
  const { username, id } = await params;
  // Scoped to the signed-in owner inside the query: another tenant's id finds nothing.
  const entry = await getAboutEntryById(id);
  if (!entry) notFound();

  return (
    <div>
      <Link
        href={adminPath(username, "/about/section-2")}
        className="inline-flex items-center gap-1.5 text-sm text-ink-500 transition-colors hover:text-ink-950 dark:hover:text-white"
      >
        <ArrowLeft size={15} />
        Experience &amp; education
      </Link>
      <h1 className="mb-6 mt-3 font-display text-2xl font-semibold tracking-tight">Edit entry</h1>
      <AboutEntryForm username={username} initial={entry} />
    </div>
  );
}
