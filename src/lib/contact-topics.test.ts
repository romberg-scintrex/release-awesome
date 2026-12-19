import { describe, it, expect } from "vitest";
import { CONTACT_TOPICS, topicLabel } from "./contact-topics";

describe("contact topics", () => {
  it("resolves every listed value to its label", () => {
    for (const t of CONTACT_TOPICS) expect(topicLabel(t.value)).toBe(t.label);
  });
  it("returns null for anything else", () => {
    expect(topicLabel("")).toBeNull();
    expect(topicLabel("Other")).toBeNull();
  });
});
