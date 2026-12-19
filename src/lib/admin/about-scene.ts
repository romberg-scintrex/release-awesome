import type { AboutSceneInput } from "@/lib/admin/types";
import { safeHref } from "@/lib/safe-url";

/**
 * The About page renders a fixed three-scene scroll story, so a tenant can have
 * at most three scenes; a fourth would be stored and never shown.
 */
export const MAX_ABOUT_SCENES = 3;

const LIMITS = {
  badgeText: 40,
  titlePrimary: 120,
  titleHighlight: 60,
  description: 600,
  bgKineticText: 30,
  buttonLabel: 30,
} as const;

export type ValidatedScene = {
  scene_order: number;
  badge_text: string | null;
  title_primary: string;
  title_highlight: string | null;
  description: string;
  text_position: "left" | "right";
  bg_kinetic_text: string | null;
  button_label: string | null;
  button_url: string | null;
  published: boolean;
};

const orNull = (s: string) => (s.trim() === "" ? null : s.trim());

/**
 * Checks and normalises a scene on the server. The client form mirrors these
 * rules for readable errors, but this is the one that counts: `button_url` is
 * rendered into an `href` on a public page, so anything that is not a plain
 * link is refused here (and ignored again at render time).
 */
export function validateAboutScene(
  input: AboutSceneInput,
): { ok: true; value: ValidatedScene } | { ok: false; error: string } {
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const title = str(input.titlePrimary).trim();
  if (!title) return { ok: false, error: "A title is required." };

  for (const [key, max] of Object.entries(LIMITS) as [keyof typeof LIMITS, number][]) {
    if (str(input[key]).trim().length > max) {
      return { ok: false, error: `That text is too long (at most ${max} characters).` };
    }
  }

  const order = Number(input.sceneOrder);
  if (!Number.isInteger(order) || order < 1 || order > MAX_ABOUT_SCENES) {
    return { ok: false, error: `Position must be 1 to ${MAX_ABOUT_SCENES}.` };
  }

  const label = str(input.buttonLabel).trim();
  const rawUrl = str(input.buttonUrl).trim();
  if ((label && !rawUrl) || (!label && rawUrl)) {
    return { ok: false, error: "A button needs both a label and a link, or neither." };
  }
  const url = rawUrl ? safeHref(rawUrl) : null;
  if (rawUrl && !url) {
    return { ok: false, error: "The button link must be a web address (https://…), a path like /projects, or an #anchor." };
  }

  return {
    ok: true,
    value: {
      scene_order: order,
      badge_text: orNull(str(input.badgeText)),
      title_primary: title,
      title_highlight: orNull(str(input.titleHighlight)),
      description: str(input.description).trim(),
      text_position: input.textPosition === "right" ? "right" : "left",
      bg_kinetic_text: orNull(str(input.bgKineticText)),
      button_label: label || null,
      button_url: url,
      published: input.published === true,
    },
  };
}
