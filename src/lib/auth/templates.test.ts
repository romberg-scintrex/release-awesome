import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const read = (n: string) => readFileSync(`supabase/email-templates/${n}.html`, "utf8");

describe("auth email templates", () => {
  it.each(["recovery", "reauthentication", "email_change"])(
    "%s carries the code and no clickable link",
    (name) => {
      const html = read(name);
      expect(html).toContain("{{ .Token }}");
      expect(html).not.toMatch(/ConfirmationURL|TokenHash|href=/);
    },
  );

  it.each(["password_changed", "email_changed"])("%s never carries a code or link", (name) => {
    const html = read(name);
    expect(html).not.toMatch(/\.Token|ConfirmationURL|TokenHash|href=/);
  });
});
