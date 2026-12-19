/**
 * The first-run checklist on a new tenant's dashboard (requirement 5.4).
 *
 * Pure: it takes what the dashboard already read and returns what is left to do.
 * An item is "done" only by a fact the owner actually set - never because a
 * default exists - so a brand-new account sees every item open.
 */

export interface ChecklistInput {
  name: string;
  /** The part of the sign-in email before `@`; the name defaults to it, so it does not count. */
  emailLocalPart: string | null;
  role: string;
  description: string;
  heroFrontURL: string | null;
  heroBackURL: string | null;
  publishedProjects: number;
}

export interface ChecklistItem {
  id: "name" | "role" | "bio" | "hero" | "project";
  label: string;
  hint: string;
  done: boolean;
  /** Where to fix it, as a sub-path under the owner's admin. */
  sub: string;
}

export interface Checklist {
  items: ChecklistItem[];
  doneCount: number;
  complete: boolean;
}

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

export function emailLocalPart(email: string | null | undefined): string | null {
  const at = (email ?? "").lastIndexOf("@");
  return at > 0 ? email!.slice(0, at) : null;
}

export function buildChecklist(i: ChecklistInput): Checklist {
  const nameSet = norm(i.name) !== "" && norm(i.name) !== norm(i.emailLocalPart);
  const items: ChecklistItem[] = [
    {
      id: "name",
      label: "Add your display name",
      hint: "It is the title of your page and of shared links. By default it is the start of your email address.",
      done: nameSet,
      sub: "/settings",
    },
    {
      id: "role",
      label: "Say what you do",
      hint: "A short role, shown under your name.",
      done: norm(i.role) !== "",
      sub: "/settings",
    },
    {
      id: "bio",
      label: "Write a short bio",
      hint: "One or two sentences for the top of your page and for link previews.",
      done: norm(i.description) !== "",
      sub: "/settings",
    },
    {
      id: "hero",
      label: "Upload your hero images",
      hint: "Without them your home page shows a plain header.",
      done: norm(i.heroFrontURL) !== "" && norm(i.heroBackURL) !== "",
      sub: "/settings",
    },
    {
      id: "project",
      label: "Publish your first project",
      hint: "Create one and switch it from Draft to Published.",
      done: i.publishedProjects > 0,
      sub: "/projects/new",
    },
  ];
  const doneCount = items.filter((x) => x.done).length;
  return { items, doneCount, complete: doneCount === items.length };
}
