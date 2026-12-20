import { parseAdminPath } from "@/lib/admin/paths";

/**
 * The guided tours for the admin panel (shown with driver.js).
 *
 * Pure data, no DOM: a step points at an element by its `data-tour` id, and the
 * runner drops any step whose element is not on the page (an empty list has no
 * row to point at, for instance). Copy lives here, not in components, so it can
 * be checked and edited in one place; `tours.test.ts` verifies that every id used
 * here exists in the markup.
 */

export interface TourStep {
  /** The `data-tour` value of the element to highlight; omitted for a centred note. */
  target?: string;
  title: string;
  description: string;
}

export type TourId =
  | "dashboard"
  | "projects"
  | "projectForm"
  | "blog"
  | "blogForm"
  | "tools"
  | "toolForm"
  | "about"
  | "aboutForm"
  | "about2"
  | "about2Form"
  | "testimonials"
  | "settings"
  | "account";

const MENU: TourStep[] = [
  {
    target: "nav-dashboard",
    title: "Dashboard",
    description: "Your starting point: shortcuts to everything you can manage.",
  },
  {
    target: "nav-projects",
    title: "Projects",
    description: "The work shown on your portfolio. Add, edit, reorder, publish or remove projects.",
  },
  {
    target: "nav-blog",
    title: "Blog",
    description: "Write posts in Markdown. A post only appears publicly once it is published.",
  },
  {
    target: "nav-tools",
    title: "Tools",
    description: "Small tools you publish on your portfolio, either built in or linking out.",
  },
  {
    target: "nav-about",
    title: "About",
    description: "Your About page: section 1 is your story in up to three scenes, section 2 lists your experience and education.",
  },
  {
    target: "nav-testimonials",
    title: "Testimonials",
    description: "Quotes from people you have worked with, shown in the “what people say” section.",
  },
  {
    target: "nav-settings",
    title: "Settings",
    description: "Your name, role, bio, social links, hero images and CV. This is what visitors see first.",
  },
  {
    target: "nav-account",
    title: "Account",
    description: "Change your password or email (a code is sent to your inbox), or delete your account.",
  },
];

const FOOTER: TourStep[] = [
  {
    target: "view-site",
    title: "View site",
    description: "Opens your public portfolio in a new tab, so you can check what visitors see.",
  },
  {
    target: "sign-out",
    title: "Sign out",
    description: "Ends your session on this device.",
  },
  {
    target: "help",
    title: "Need this again?",
    description: "Press Guide on any page to replay the tour for that page.",
  },
];

const LIST_ROW = (noun: string): TourStep[] => [
  {
    target: "row-reorder",
    title: "Reorder",
    description: `Drag this handle to change the order your ${noun} appear in on the site.`,
  },
  {
    target: "row-move",
    title: "Move up or down",
    description: "Prefer buttons? These move the item one place at a time.",
  },
  {
    target: "row-edit",
    title: "Edit",
    description: "Open this item to change its content.",
  },
  {
    target: "row-publish",
    title: "Publish or hide",
    description: "Published items are public; a hidden one stays a draft that only you can see.",
  },
  {
    target: "row-delete",
    title: "Delete",
    description: "Asks you to confirm first. Deleting cannot be undone.",
  },
];

const FORM_END = (what: string): TourStep[] => [
  {
    target: "form-publish",
    title: "Draft or published",
    description: `A draft is saved but not shown. Switch this on when the ${what} is ready.`,
  },
  {
    target: "form-save",
    title: "Save",
    description: "Nothing is stored until you save. If saving fails, what you typed stays in the form.",
  },
];

const TOURS: Record<TourId, TourStep[]> = {
  dashboard: [
    {
      title: "Welcome to your admin panel",
      description: "A short tour of the menu and the buttons you will use. You can leave it at any time.",
    },
    { target: "checklist", title: "Get started", description: "The quickest way to a finished portfolio. Each item links to where you do it, and the list disappears when you are done." },
    { target: "stats", title: "Your content at a glance", description: "How many projects, posts, tools and testimonials you have, and how many are published. Click one to open it." },
    ...MENU,
    ...FOOTER,
  ],
  projects: [
    { target: "new-item", title: "New project", description: "Create a project. It starts as a draft." },
    ...LIST_ROW("projects"),
    { target: "nav-projects", title: "Back here any time", description: "Projects is always one click away in the menu." },
  ],
  projectForm: [
    { target: "form-title", title: "The basics", description: "A title and a short description are what visitors see in the list." },
    ...FORM_END("project"),
  ],
  blog: [
    { target: "new-item", title: "New post", description: "Start a post. Write it in Markdown." },
    ...LIST_ROW("posts"),
  ],
  blogForm: [
    { target: "form-title", title: "Title and content", description: "Write the post in Markdown. The address (slug) is built from the title." },
    ...FORM_END("post"),
  ],
  tools: [
    { target: "new-item", title: "New tool", description: "Add a tool. Pick whether it runs here or links to another site." },
    ...LIST_ROW("tools"),
  ],
  toolForm: [
    { target: "form-title", title: "Details", description: "Name it and say what it does in one line." },
    ...FORM_END("tool"),
  ],
  about: [
    { target: "about-guide", title: "How to set up this page", description: "A short guide with tips. Open it whenever you are unsure what to write." },
    { target: "about-tabs", title: "Two sections", description: "Section 1 is your story. Section 2 is your experience and education: switch here." },
    { target: "new-item", title: "New scene", description: "Add a scene to your About story. You can have up to three." },
    { target: "row-edit", title: "Edit", description: "Change the text, the side it sits on, or its button." },
    { target: "row-publish", title: "Publish or hide", description: "A hidden scene is a draft and does not appear on your page." },
    { target: "row-delete", title: "Delete", description: "Asks you to confirm first. Deleting cannot be undone." },
  ],
  aboutForm: [
    { target: "form-title", title: "Title", description: "The headline of this scene." },
    ...FORM_END("scene"),
  ],
  about2: [
    { target: "about-guide", title: "How to set up this page", description: "Steps and tips for a section people actually read. Open it whenever you are unsure." },
    { target: "about-tabs", title: "Two sections", description: "Back to your story in section 1, or stay here for experience and education." },
    { target: "new-item", title: "Add an entry", description: "Add a job under Experience, or a degree under Education. Section 2 appears on your page once one is published." },
    { target: "row-edit", title: "Edit", description: "Change the role, the years or the description." },
    { target: "row-publish", title: "Publish or hide", description: "A hidden entry is a draft and is not shown on your page." },
    { target: "row-delete", title: "Delete", description: "Asks you to confirm first. Deleting cannot be undone." },
  ],
  about2Form: [
    { target: "form-title", title: "Role or degree", description: "What you did or studied. The ? buttons next to each field explain what to write." },
    ...FORM_END("entry"),
  ],
  testimonials: [
    { target: "testimonial-add", title: "Add a testimonial", description: "Type the quote, who said it and their role, then add it." },
    { target: "testimonial-row", title: "Each testimonial", description: "Edit it in place. Hide it, delete it, or save your changes." },
  ],
  settings: [
    { target: "settings-profile", title: "Profile", description: "Your name, role and bio. This becomes your page title and link preview." },
    { target: "settings-social", title: "Social links", description: "Only valid links are shown on your site; leave a field empty to hide it." },
    { target: "settings-images", title: "Images", description: "Hero images for your home page. Without them your page shows a plain header." },
    { target: "settings-cv", title: "CV / Résumé", description: "Upload a file to add a download button to your hero." },
    { target: "form-save", title: "Save", description: "Settings are applied when you press Save." },
  ],
  account: [
    { target: "account-password", title: "Change password", description: "We email a one-time code to your current address; you need it to set a new password." },
    { target: "account-email", title: "Change email", description: "Codes are sent to the new address (and the old one). Contact-form messages go to this email." },
    { target: "account-delete", title: "Delete account", description: "Permanently removes your account, portfolio and files. You must type your username and password." },
  ],
};

export function tourSteps(id: TourId): TourStep[] {
  return TOURS[id];
}

/** Every `data-tour` id a tour refers to. */
export function allTourTargets(): string[] {
  return [...new Set(Object.values(TOURS).flat().flatMap((s) => (s.target ? [s.target] : [])))];
}

/** Which tour belongs to the page at `pathname`. Unknown pages get the menu tour. */
export function tourForPath(pathname: string): TourId {
  const parsed = parseAdminPath(pathname);
  if (!parsed) return "dashboard";
  const [section = "", child = ""] = parsed.sub.split("/").filter(Boolean);
  const isForm = child !== ""; // /projects/new or /projects/<id>
  switch (section) {
    case "projects":
      return isForm ? "projectForm" : "projects";
    case "blog":
      return isForm ? "blogForm" : "blog";
    case "tools":
      return isForm ? "toolForm" : "tools";
    case "about": {
      // /about/section-2 is the list, /about/section-2/new|<id> its form.
      if (child === "section-2") {
        const third = parsed.sub.split("/").filter(Boolean)[2] ?? "";
        return third !== "" ? "about2Form" : "about2";
      }
      return isForm ? "aboutForm" : "about";
    }
    case "testimonials":
      return "testimonials";
    case "settings":
      return "settings";
    case "account":
      return "account";
    default:
      return "dashboard";
  }
}
