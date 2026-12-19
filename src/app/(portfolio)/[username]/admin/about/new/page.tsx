import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { redirect } from "next/navigation";
import { AboutSceneForm } from "@/components/Fragments/AboutSceneForm";
import { getListAboutScenes } from "@/lib/admin/queries";
import { MAX_ABOUT_SCENES } from "@/lib/admin/about-scene";
import { adminPath } from "@/lib/admin/paths";

export const dynamic = "force-dynamic";

export default async function NewAboutScenePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const scenes = await getListAboutScenes();
  // Already full: go back to the list, which says why.
  if (scenes.length >= MAX_ABOUT_SCENES) redirect(adminPath(username, "/about"));

  const taken = new Set(scenes.map((s) => s.scene_order));
  const next = Array.from({ length: MAX_ABOUT_SCENES }, (_, i) => i + 1).find((n) => !taken.has(n)) ?? 1;

  return (
    <div>
      <Link
        href={adminPath(username, "/about")}
        className="inline-flex items-center gap-1.5 text-sm text-ink-500 transition-colors hover:text-ink-950 dark:hover:text-white"
      >
        <ArrowLeft size={15} />
        About
      </Link>
      <h1 className="mb-6 mt-3 font-display text-2xl font-semibold tracking-tight">New scene</h1>
      <AboutSceneForm username={username} nextPosition={next} />
    </div>
  );
}
