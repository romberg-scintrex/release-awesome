import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { BlogForm } from "@/components/Fragments/BlogForm";
import { adminPath } from "@/lib/admin/paths";

export const dynamic = "force-dynamic";

export default async function NewBlogPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) notFound();

  return (
    <div>
      <Link
        href={adminPath(username, "/blog")}
        className="inline-flex items-center gap-1.5 text-sm text-ink-500 transition-colors hover:text-ink-950 dark:hover:text-white"
      >
        <ArrowLeft size={15} />
        Blog
      </Link>
      <h1 className="mb-6 mt-3 font-display text-2xl font-semibold tracking-tight">New post</h1>
      <BlogForm username={username} userId={user.id} />
    </div>
  );
}
