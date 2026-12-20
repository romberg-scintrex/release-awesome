"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Eye, EyeOff } from "lucide-react";
import { createAboutEntry, updateAboutEntry } from "@/app/admin/action";
import { validateAboutEntry, MIN_YEAR } from "@/lib/admin/about-entry";
import { adminPath } from "@/lib/admin/paths";
import type { AboutEntryInput } from "@/lib/admin/types";
import type { AboutEntry, AboutEntryKind } from "@/lib/types";
import { HelpTip } from "@/components/Elements/HelpTip";
import { cn } from "@/lib/utils";

const input =
  "h-10 w-full rounded-xl border border-black/10 bg-white px-3 text-sm focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/40 dark:border-white/10 dark:bg-ink-800";
const labelCls = "mb-1.5 flex items-center gap-1 text-xs font-medium uppercase tracking-[0.14em] text-ink-400";
const card = "rounded-2xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-ink-900";

const COPY: Record<AboutEntryKind, { title: string; titleHint: string; org: string; orgHint: string; titlePh: string; orgPh: string; descHint: string }> = {
  experience: {
    title: "Role",
    titleHint: "Your job title, as you would put it on a CV.",
    titlePh: "Senior Backend Engineer",
    org: "Company",
    orgHint: "Where you did it. Freelance or self-employed is fine to write here too.",
    orgPh: "Acme Ltd",
    descHint: "Two or three lines on what you achieved, with a number if you have one. Plain text.",
  },
  education: {
    title: "Degree or programme",
    titleHint: "What you studied, for example a degree, diploma or bootcamp.",
    titlePh: "BSc Computer Science",
    org: "School",
    orgHint: "The university, school or provider.",
    orgPh: "University of Example",
    descHint: "Optional. Honours, a thesis topic, or what you focused on. Plain text.",
  },
};

export function AboutEntryForm({
  initial,
  username,
  defaultKind = "experience",
}: Readonly<{
  initial?: AboutEntry;
  /** Whose panel this is, for the post-save redirect. */
  username: string;
  defaultKind?: AboutEntryKind;
}>) {
  const router = useRouter();
  const editing = Boolean(initial);

  const [kind, setKind] = useState<AboutEntryKind>(initial?.kind ?? defaultKind);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [organization, setOrganization] = useState(initial?.organization ?? "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [startYear, setStartYear] = useState(initial ? String(initial.startYear) : "");
  const [endYear, setEndYear] = useState(initial?.endYear ? String(initial.endYear) : "");
  const [current, setCurrent] = useState(initial?.current ?? false);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [published, setPublished] = useState(initial?.published ?? true);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const c = COPY[kind];
  const thisYear = new Date().getFullYear();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const payload: AboutEntryInput = {
      kind,
      title,
      organization,
      location,
      startYear,
      endYear,
      current,
      description,
      published,
    };
    // Same rules as the server, so the message is immediate and typed text is kept.
    const checked = validateAboutEntry(payload);
    if (!checked.ok) return setError(checked.error);

    setSaving(true);
    const res = initial ? await updateAboutEntry(initial.id, payload) : await createAboutEntry(payload);
    setSaving(false);
    if (!res.ok) return setError(res.error ?? "Could not save this entry.");

    router.push(adminPath(username, "/about/section-2"));
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-2xl space-y-5">
      <div className={card}>
        <p className={labelCls} id="entry-kind-label">
          Type
          <HelpTip label="About the type">
            Experience is work. Education is study. They appear as two separate groups on your About page.
          </HelpTip>
        </p>
        <div role="group" aria-labelledby="entry-kind-label" className="flex gap-2">
          {(["experience", "education"] as AboutEntryKind[]).map((k) => (
            <button
              type="button"
              key={k}
              onClick={() => setKind(k)}
              aria-pressed={kind === k}
              disabled={editing && initial?.kind !== k}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm capitalize transition-colors disabled:opacity-40",
                kind === k
                  ? "border-transparent bg-ink-950 text-white dark:bg-white dark:text-ink-950"
                  : "border-black/15 text-ink-500 hover:text-ink-950 dark:border-white/15 dark:hover:text-white",
              )}
            >
              {k}
            </button>
          ))}
        </div>
        {editing && <p className="mt-2 text-xs text-ink-400">To change the type, add a new entry and delete this one.</p>}
      </div>

      <div className={card}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="entry-title">
              {c.title}
              <HelpTip label={`About ${c.title}`}>{c.titleHint}</HelpTip>
            </label>
            <input
              id="entry-title"
              data-tour="form-title"
              className={input}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder={c.titlePh}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="entry-org">
              {c.org}
              <HelpTip label={`About ${c.org}`}>{c.orgHint}</HelpTip>
            </label>
            <input id="entry-org" className={input} value={organization} onChange={(e) => setOrganization(e.target.value)} maxLength={120} placeholder={c.orgPh} />
          </div>
          <div>
            <label className={labelCls} htmlFor="entry-loc">
              Place (optional)
              <HelpTip label="About place">City and country, or &quot;Remote&quot;.</HelpTip>
            </label>
            <input id="entry-loc" className={input} value={location} onChange={(e) => setLocation(e.target.value)} maxLength={80} />
          </div>
        </div>
      </div>

      <div className={card}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls} htmlFor="entry-start">
              Start year
              <HelpTip label="About the start year">Four digits, from {MIN_YEAR} to next year ({thisYear + 1}).</HelpTip>
            </label>
            <input
              id="entry-start"
              inputMode="numeric"
              className={input}
              value={startYear}
              onChange={(e) => setStartYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder={String(thisYear - 2)}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="entry-end">
              End year
              <HelpTip label="About the end year">Leave empty if you only know the start, or tick &quot;still ongoing&quot;.</HelpTip>
            </label>
            <input
              id="entry-end"
              inputMode="numeric"
              disabled={current}
              className={cn(input, "disabled:opacity-50")}
              value={current ? "" : endYear}
              onChange={(e) => setEndYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder={current ? "Present" : String(thisYear)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={current} onChange={(e) => setCurrent(e.target.checked)} className="h-4 w-4 rounded border-black/20" />
            {kind === "education" ? "I am still studying here" : "I still do this"}
          </label>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="entry-desc">
              Description (optional)
              <HelpTip label="About the description">{c.descHint}</HelpTip>
            </label>
            <textarea
              id="entry-desc"
              rows={4}
              maxLength={600}
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/40 dark:border-white/10 dark:bg-ink-800"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <p className="mt-1 text-right text-xs text-ink-400">{description.length}/600</p>
          </div>
        </div>
      </div>

      <div className={cn(card, "flex items-center gap-2")}>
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
        <HelpTip label="About publishing">A draft is saved but not shown. Section 2 appears on your About page once one entry is published.</HelpTip>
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
        {editing ? "Save changes" : "Add entry"}
      </button>
    </form>
  );
}
