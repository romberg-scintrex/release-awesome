/**
 * Topics offered on the platform-level contact form (/contact).
 *
 * One list, used by the form to render the select and by /api/contact to
 * re-validate it: the client is never trusted, so a topic outside this list is
 * a 422 rather than free text landing in the operator's subject line.
 */
export const CONTACT_TOPICS = [
  { value: "report-data", label: "Report incorrect data" },
  { value: "privacy-request", label: "Privacy request" },
  { value: "other", label: "Other" },
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number]["value"];

export function topicLabel(value: string): string | null {
  return CONTACT_TOPICS.find((t) => t.value === value)?.label ?? null;
}
