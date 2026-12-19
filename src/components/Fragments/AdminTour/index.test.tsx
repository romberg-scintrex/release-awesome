import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const h = vi.hoisted(() => ({
  path: "/alice/admin",
  drive: vi.fn(),
  destroy: vi.fn(),
  config: vi.fn(),
}));

vi.mock("next/navigation", () => ({ usePathname: () => h.path }));
vi.mock("driver.js/dist/driver.css", () => ({}));
vi.mock("driver.js", () => ({
  driver: (cfg: unknown) => {
    h.config(cfg);
    return { drive: h.drive, destroy: h.destroy };
  },
}));

import { AdminTour } from "./index";

function mountTargets(...ids: string[]) {
  for (const id of ids) {
    const el = document.createElement("div");
    el.setAttribute("data-tour", id);
    document.body.appendChild(el);
  }
}

beforeEach(() => {
  h.path = "/alice/admin";
  h.drive.mockReset();
  h.destroy.mockReset();
  h.config.mockReset();
  window.localStorage.clear();
  document.body.querySelectorAll("[data-tour]").forEach((n) => n.remove());
});
afterEach(() => vi.useRealTimers());

describe("AdminTour", () => {
  it("Guide starts the tour for this page, skipping steps whose element is absent", async () => {
    h.path = "/alice/admin/projects";
    mountTargets("new-item", "nav-projects"); // no rows on the page
    const user = userEvent.setup();
    render(<AdminTour username="alice" />);
    await user.click(screen.getByRole("button", { name: "Guide" }));
    await vi.waitFor(() => expect(h.drive).toHaveBeenCalled());
    const cfg = h.config.mock.calls[0][0] as { steps: { element?: string }[] };
    expect(cfg.steps.map((s) => s.element)).toEqual(['[data-tour="new-item"]', '[data-tour="nav-projects"]']);
  });

  it("does nothing when no step has an element on the page", async () => {
    h.path = "/alice/admin/settings";
    const user = userEvent.setup();
    render(<AdminTour username="alice" />);
    await user.click(screen.getByRole("button", { name: "Guide" }));
    expect(h.drive).not.toHaveBeenCalled();
  });

  it("opens by itself once on the dashboard, and not again after it is closed", async () => {
    vi.useFakeTimers();
    mountTargets("nav-dashboard");
    render(<AdminTour username="alice" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    expect(h.drive).toHaveBeenCalledTimes(1);

    // Closing marks it seen.
    (h.config.mock.calls[0][0] as { onDestroyed: () => void }).onDestroyed();
    h.drive.mockClear();
    render(<AdminTour username="alice" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    expect(h.drive).not.toHaveBeenCalled();
  });

  it("never opens by itself outside the dashboard", async () => {
    vi.useFakeTimers();
    h.path = "/alice/admin/projects";
    mountTargets("new-item");
    render(<AdminTour username="alice" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(h.drive).not.toHaveBeenCalled();
  });

  it("remembers per username", async () => {
    vi.useFakeTimers();
    window.localStorage.setItem("admin-tour-seen:bob", "1");
    mountTargets("nav-dashboard");
    render(<AdminTour username="alice" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    expect(h.drive).toHaveBeenCalled(); // alice has not seen it; bob having seen it is irrelevant
  });
});
