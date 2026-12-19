import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TenantFooter } from ".";
import type { Profile } from "@/lib/types";

// Owner values that must never appear on a tenant's footer. Distinctive, so a
// fallback to site_settings or SITE would be unmistakable.
const OWNER_CANARIES = ["Gregorius Dimas A Yudhana", "dimasyudhana", "dimas.yudhana@gmail.com"];

function profile(over: Partial<Profile> = {}): Profile {
  return {
    id: "p-1",
    username: "alice",
    name: "Alice Example",
    shortName: "Alice",
    description: "",
    email: "",
    social: { github: "", linkedin: "", facebook: "", instagram: "" },
    ...over,
  } as unknown as Profile;
}

describe("TenantFooter", () => {
  it("shows the tenant's own name and links under /:username", () => {
    const { container } = render(<TenantFooter profile={profile()} />);
    expect(screen.getAllByText(/Alice Example/).length).toBeGreaterThan(0);
    const hrefs = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining(["/alice", "/alice/about", "/alice/blog", "/alice/contact"]));
  });

  it("renders nothing for empty fields instead of falling back to the owner", () => {
    const { container } = render(<TenantFooter profile={profile()} />);
    const text = container.textContent ?? "";
    for (const c of OWNER_CANARIES) expect(text).not.toContain(c);
    expect(screen.queryByText("Elsewhere")).toBeNull();
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it("drops javascript: and other non-http social URLs", () => {
    const { container } = render(
      <TenantFooter
        profile={profile({
          social: {
            github: "javascript:alert(1)",
            linkedin: "https://linkedin.com/in/alice",
            facebook: "data:text/html,x",
            instagram: "",
          },
        })}
      />,
    );
    const hrefs = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "");
    expect(hrefs.some((h) => h.startsWith("javascript:") || h.startsWith("data:"))).toBe(false);
    expect(hrefs).toContain("https://linkedin.com/in/alice");
  });

  it("does not render a mailto with injected parameters", () => {
    const { container } = render(<TenantFooter profile={profile({ email: "a@b.co?bcc=evil@x.com" })} />);
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });
});
