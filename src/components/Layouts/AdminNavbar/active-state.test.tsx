/**
 * Exactly one admin nav item is active for any admin path.
 *
 * The list mixes `exact: true` for the dashboard with prefix matching for
 * everything else, which is the arrangement that produces two active items if
 * it is got wrong: `/admin/projects/new` starts with both `/admin` and
 * `/admin/projects`.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({ pathname: "/alice/admin" }));

vi.mock("next/navigation", () => ({
  usePathname: () => h.pathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { NavbarAdmin, adminNavItems } from "./index";

const ITEMS = adminNavItems("alice");

function activeLabels(): string[] {
  return screen
    .getAllByRole("link")
    .filter((el) => el.getAttribute("aria-current") === "page")
    .map((el) => el.textContent?.trim() ?? "");
}

beforeEach(() => {
  h.pathname = "/alice/admin";
});

describe("admin nav active state", () => {
  it.each([
    ["/alice/admin", "Dashboard"],
    ["/alice/admin/projects", "Projects"],
    ["/alice/admin/projects/new", "Projects"],
    ["/alice/admin/projects/abc-123", "Projects"],
    ["/alice/admin/blog", "Blog"],
    ["/alice/admin/blog/new", "Blog"],
    ["/alice/admin/tools", "Tools"],
    ["/alice/admin/tools/abc-123", "Tools"],
    ["/alice/admin/testimonials", "Testimonials"],
    ["/alice/admin/settings", "Settings"],
  ])("%s marks exactly %s", (pathname, expected) => {
    h.pathname = pathname;
    render(<NavbarAdmin username="alice" />);
    expect(activeLabels()).toEqual([expected]);
  });

  it("never marks two items at once on a nested path", () => {
    // The case the mix of exact and prefix matching exists to handle: a nested
    // path is a prefix match for its section AND starts with /admin.
    for (const item of ITEMS) {
      if (!item.href || item.href === "/alice/admin") continue;
      h.pathname = `${item.href}/deeply/nested`;
      const { unmount } = render(<NavbarAdmin username="alice" />);
      expect(activeLabels()).toHaveLength(1);
      unmount();
    }
  });

  it("renders every item as a link", () => {
    render(<NavbarAdmin username="alice" />);
    expect(screen.getAllByRole("link")).toHaveLength(ITEMS.length);
  });
});
