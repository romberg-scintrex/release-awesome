import { Lightbulb } from "lucide-react";

export type AboutGuideSection = 1 | 2;

const GUIDE: Record<AboutGuideSection, { title: string; steps: string[]; tips: string[] }> = {
  1: {
    title: "How to set up your About page - section 1: your story",
    steps: [
      "Add up to three scenes. They play one after the other as a visitor scrolls.",
      "Use them as: 1) who you are, 2) what you do and how you work, 3) what you want next.",
      "Publish each scene. A draft does not appear on your page.",
    ],
    tips: [
      "One idea per scene, in a sentence or two. Visitors skim.",
      "Start with what you do for other people, not with your job title.",
      "Use the button on scene 1 or 3 for the one thing you most want a visitor to do (see your work, get in touch).",
      "Add your photo in Settings: the About page shows it next to your story.",
    ],
  },
  2: {
    title: "How to set up your About page - section 2: experience and education",
    steps: [
      "Add your jobs under Experience and your studies under Education. Section 2 appears on your About page as soon as you publish one entry; with none, it is not shown.",
      "Fill in the role, where it was and the years. Tick \"I still do this\" for something ongoing.",
      "Publish the entry. Newest comes first automatically.",
    ],
    tips: [
      "Say what you achieved, not only what you were called: \"Cut checkout time by 30%\" beats \"Responsible for checkout\".",
      "Two or three lines per entry. Link out to a project for the detail.",
      "Keep to what is relevant, up to 10 entries of each kind.",
      "Do not add anything you would not want a stranger to see: this page is public.",
    ],
  },
};

/**
 * The "how do I set this up" panel at the top of each About admin page.
 *
 * Plain text and a native <details>, so it needs no script, is keyboard
 * accessible, and stays out of the way once read. Open by default on an empty
 * section, where a new owner needs it most.
 */
export function AboutGuide({
  section,
  defaultOpen = false,
}: Readonly<{ section: AboutGuideSection; defaultOpen?: boolean }>) {
  const g = GUIDE[section];
  return (
    <details
      open={defaultOpen}
      data-tour="about-guide"
      className="group mt-5 rounded-2xl border border-accent/30 bg-accent/5 p-4 text-sm"
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-ink-950 dark:text-white">
        <Lightbulb size={16} className="shrink-0 text-accent" aria-hidden />
        {g.title}
      </summary>
      <ol className="mt-3 list-decimal space-y-1.5 pl-6 text-ink-600 dark:text-ink-200">
        {g.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-ink-400">Tips that work</p>
      <ul className="mt-1.5 list-disc space-y-1 pl-6 text-ink-600 dark:text-ink-200">
        {g.tips.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </details>
  );
}
