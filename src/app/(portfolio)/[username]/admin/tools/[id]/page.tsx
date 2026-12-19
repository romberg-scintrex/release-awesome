import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getToolById } from "@/lib/admin/queries";
import { ToolForm } from "@/components/Fragments/ToolForm";
import { createClient } from "@/lib/supabase/server";
import { adminPath } from "@/lib/admin/paths";

export const dynamic = "force-dynamic";

export default async function EditToolPage({
  params,
}: {
  params: Promise<{ id: string; username: string }>;
}) {
  const { id, username } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) notFound();

  const tool = await getToolById(id);
  if (!tool) notFound();

  return (
    <div>
      <Link
        href={adminPath(username, "/tools")}
        className="inline-flex items-center gap-1.5 text-sm text-ink-500 transition-colors hover:text-ink-950 dark:hover:text-white"
      >
        <ArrowLeft size={15} />
        Tools
      </Link>
      <h1 className="mb-6 mt-3 font-display text-2xl font-semibold tracking-tight">
        Edit - {tool.name}
      </h1>
      <ToolForm username={username} initial={tool} userId={user.id} />
    </div>
  );
}
