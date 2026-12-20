import Link from "next/link";
import { Plus, Pencil, UserRound } from "lucide-react";
import { getListAboutScenes } from "@/lib/admin/queries";
import { MAX_ABOUT_SCENES } from "@/lib/admin/about-scene";
import { adminPath } from "@/lib/admin/paths";
import { AboutSceneRowActions } from "@/components/Fragments/AboutSceneRowActions";
import { AboutGuide } from "@/components/Fragments/AboutGuide";
import { AboutTabs } from "@/components/Fragments/AboutTabs";
import { HelpTip } from "@/components/Elements/HelpTip";

export const dynamic = "force-dynamic";

export default async function AdminAbout({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const scenes = await getListAboutScenes();
  const full = scenes.length >= MAX_ABOUT_SCENES;

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">About · Your story</h1>
          <p className="mt-1 text-sm text-ink-400">
            Section 1 of your About page: your story, told in up to {MAX_ABOUT_SCENES} scenes.{" "}
            <HelpTip label="What is a scene?">
              A scene is one screen of the story. Visitors move through them by scrolling, so keep each
              to one idea.
            </HelpTip>{" "}
            {scenes.length} of {MAX_ABOUT_SCENES} used.
          </p>
        </div>
        {!full && (
          <Link
            href={adminPath(username, "/about/new")}
            data-tour="new-item"
            className="inline-flex items-center gap-2 rounded-full bg-ink-950 px-4 py-2 text-sm font-medium text-white transition-transform hover:-translate-y-0.5 dark:bg-white dark:text-ink-950"
          >
            <Plus size={16} />
            New scene
          </Link>
        )}
      </header>

      <AboutTabs username={username} active={1} />
      <AboutGuide section={1} defaultOpen={scenes.length === 0} />

      {scenes.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-black/15 p-12 text-center text-sm text-ink-400 dark:border-white/15">
          No scenes yet. Until you add one, your About page shows just your short bio.
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {scenes.map((s) => (
            <li
              key={s.id}
              className="flex items-center gap-4 rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-ink-900"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/5 text-sm font-semibold dark:bg-white/10">
                {s.scene_order}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <UserRound size={14} className="shrink-0 text-ink-400" />
                  <span className="truncate font-medium">{s.title_primary}</span>
                  <span
                    className={
                      s.published
                        ? "shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400"
                        : "shrink-0 rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-400 dark:bg-white/10"
                    }
                  >
                    {s.published ? "Published" : "Draft"}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-ink-400">{s.description || "No text"}</p>
              </div>
              <Link
                href={adminPath(username, `/about/${s.id}`)}
                data-tour="row-edit"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/10 px-3 text-xs font-medium text-ink-600 transition-colors hover:text-ink-950 dark:border-white/10 dark:text-ink-300 dark:hover:text-white"
              >
                <Pencil size={13} />
                Edit
              </Link>
              <AboutSceneRowActions id={s.id} published={s.published} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
