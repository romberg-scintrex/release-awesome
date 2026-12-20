import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AboutEntryForm } from "@/components/Fragments/AboutEntryForm";
import { adminPath } from "@/lib/admin/paths";

export const dynamic = "force-dynamic";

export default async function NewAboutEntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const [{ username }, { kind }] = await Promise.all([params, searchParams]);
  const defaultKind = kind === "education" ? "education" : "experience";

  return (
    <div>
      <Link
        href={adminPath(username, "/about/section-2")}
        className="inline-flex items-center gap-1.5 text-sm text-ink-500 transition-colors hover:text-ink-950 dark:hover:text-white"
      >
        <ArrowLeft size={15} />
        Experience &amp; education
      </Link>
      <h1 className="mb-6 mt-3 font-display text-2xl font-semibold tracking-tight">
        New {defaultKind} entry
      </h1>
      <AboutEntryForm username={username} defaultKind={defaultKind} />
    </div>
  );
}
