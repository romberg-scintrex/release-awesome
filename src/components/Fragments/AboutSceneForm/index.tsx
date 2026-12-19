"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Eye, EyeOff } from "lucide-react";
import { createAboutScene, updateAboutScene } from "@/app/admin/action";
import { MAX_ABOUT_SCENES, validateAboutScene } from "@/lib/admin/about-scene";
import { adminPath } from "@/lib/admin/paths";
import type { AboutSceneInput } from "@/lib/admin/types";
import type { AdminAboutScene } from "@/lib/admin/queries";
import { cn } from "@/lib/utils";

const input =
  "h-10 w-full rounded-xl border border-black/10 bg-white px-3 text-sm focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/40 dark:border-white/10 dark:bg-ink-800";
const labelCls = "mb-1.5 block text-xs font-medium uppercase tracking-[0.14em] text-ink-400";
const card = "rounded-2xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-ink-900";

export function AboutSceneForm({
  initial,
  username,
  nextPosition,
}: Readonly<{
  initial?: AdminAboutScene;
  /** Whose panel this is, for the post-save redirect. */
  username: string;
  /** The first free position, for a new scene. */
  nextPosition?: number;
}>) {
  const router = useRouter();
  const editing = Boolean(initial);

  const [sceneOrder, setSceneOrder] = useState(initial?.scene_order ?? nextPosition ?? 1);
  const [badgeText, setBadgeText] = useState(initial?.badge_text ?? "");
  const [titlePrimary, setTitlePrimary] = useState(initial?.title_primary ?? "");
  const [titleHighlight, setTitleHighlight] = useState(initial?.title_highlight ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [textPosition, setTextPosition] = useState<"left" | "right">(initial?.text_position ?? "left");
  const [bgKineticText, setBgKineticText] = useState(initial?.bg_kinetic_text ?? "");
  const [buttonLabel, setButtonLabel] = useState(initial?.button_label ?? "");
  const [buttonUrl, setButtonUrl] = useState(initial?.button_url ?? "");
  const [published, setPublished] = useState(initial?.published ?? true);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const payload: AboutSceneInput = {
      sceneOrder,
      badgeText,
      titlePrimary,
      titleHighlight,
      description,
      textPosition,
      bgKineticText,
      buttonLabel,
      buttonUrl,
      published,
    };
    // Same rules as the server, so the message is immediate and typed text is kept.
    const checked = validateAboutScene(payload);
    if (!checked.ok) return setError(checked.error);

    setSaving(true);
    const res = initial ? await updateAboutScene(initial.id, payload) : await createAboutScene(payload);
    setSaving(false);
    if (!res.ok) return setError(res.error ?? "Could not save this scene.");

    router.push(adminPath(username, "/about"));
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-2xl space-y-5">
      <div className={card}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="scene-title">Title</label>
            <input
              id="scene-title"
              data-tour="form-title"
              className={input}
              value={titlePrimary}
              onChange={(e) => setTitlePrimary(e.target.value)}
              maxLength={120}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="scene-highlight">Highlighted words</label>
            <input id="scene-highlight" className={input} value={titleHighlight} onChange={(e) => setTitleHighlight(e.target.value)} maxLength={60} />
          </div>
          <div>
            <label className={labelCls} htmlFor="scene-badge">Small label above</label>
            <input id="scene-badge" className={input} value={badgeText} onChange={(e) => setBadgeText(e.target.value)} maxLength={40} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="scene-desc">Text</label>
            <textarea
              id="scene-desc"
              rows={4}
              maxLength={600}
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/40 dark:border-white/10 dark:bg-ink-800"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className={card}>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className={labelCls} htmlFor="scene-pos">Position</label>
            <select id="scene-pos" className={input} value={sceneOrder} onChange={(e) => setSceneOrder(Number(e.target.value))}>
              {Array.from({ length: MAX_ABOUT_SCENES }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="scene-side">Text side</label>
            <select
              id="scene-side"
              className={input}
              value={textPosition}
              onChange={(e) => setTextPosition(e.target.value === "right" ? "right" : "left")}
            >
              <option value="left">Left</option>
              <option value="right">Right</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="scene-bg">Background word</label>
            <input id="scene-bg" className={input} value={bgKineticText} onChange={(e) => setBgKineticText(e.target.value)} maxLength={30} />
          </div>
          <div>
            <label className={labelCls} htmlFor="scene-btn">Button label</label>
            <input id="scene-btn" className={input} value={buttonLabel} onChange={(e) => setButtonLabel(e.target.value)} maxLength={30} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="scene-url">Button link</label>
            <input
              id="scene-url"
              className={input}
              value={buttonUrl}
              onChange={(e) => setButtonUrl(e.target.value)}
              placeholder="https://… or /projects"
            />
          </div>
        </div>
        <p className="mt-3 text-xs text-ink-400">
          Buttons appear on the first and third scenes. Leave both fields empty for no button.
        </p>
      </div>

      <div className={card}>
        <button
          type="button"
          onClick={() => setPublished((v) => !v)}
          aria-pressed={published}
          data-tour="form-publish"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
            published
              ? "border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
              : "border-black/10 text-ink-400 dark:border-white/10",
          )}
        >
          {published ? <Eye size={13} /> : <EyeOff size={13} />}
          {published ? "Published" : "Draft"}
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        data-tour="form-save"
        className="inline-flex h-11 items-center gap-2 rounded-xl bg-ink-950 px-5 text-sm font-medium text-white transition-colors hover:bg-ink-800 disabled:opacity-60 dark:bg-white dark:text-ink-950 dark:hover:bg-ink-100"
      >
        {saving && <Loader2 size={16} className="animate-spin" />}
        {editing ? "Save changes" : "Create scene"}
      </button>
    </form>
  );
}
