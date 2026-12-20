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

  it("renders every item as a link, except About, which is a group of two", () => {
    render(<NavbarAdmin username="alice" />);
    const groups = ITEMS.filter((i) => i.children).length;
    expect(groups).toBe(1);
    // The group's own button is not a link, and its children stay hidden until it is open.
    expect(screen.getAllByRole("link")).toHaveLength(ITEMS.length - groups);
    expect(screen.getByRole("button", { name: /about/i })).toBeInTheDocument();
  });

  describe("About sections", () => {
    it.each([
      ["/alice/admin/about", "Section 1 · Your story"],
      ["/alice/admin/about/new", "Section 1 · Your story"],
      ["/alice/admin/about/3f2a-scene-id", "Section 1 · Your story"],
      ["/alice/admin/about/section-2", "Section 2 · Experience & education"],
      ["/alice/admin/about/section-2/new", "Section 2 · Experience & education"],
      ["/alice/admin/about/section-2/9c1d-entry-id", "Section 2 · Experience & education"],
    ])("%s marks exactly %s", (pathname, expected) => {
      h.pathname = pathname;
      render(<NavbarAdmin username="alice" />);
      expect(activeLabels()).toEqual([expected]);
    });

    it("opens the group on an About page and offers both sections", () => {
      h.pathname = "/alice/admin/about/section-2";
      render(<NavbarAdmin username="alice" />);
      const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
      expect(hrefs).toContain("/alice/admin/about");
      expect(hrefs).toContain("/alice/admin/about/section-2");
    });
  });
});
