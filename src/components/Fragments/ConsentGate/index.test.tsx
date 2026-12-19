import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const h = vi.hoisted(() => ({ accept: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/admin/account", () => ({ acceptConsent: h.accept, deleteOwnAccount: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: h.refresh }) }));

import { ConsentGate } from "./index";

beforeEach(() => {
  h.accept.mockReset().mockResolvedValue({ ok: true });
  h.refresh.mockReset();
});

describe("ConsentGate", () => {
  it("cannot be accepted until the box is ticked", async () => {
    const user = userEvent.setup();
    render(<ConsentGate username="alice" existing={false} canDelete />);
    const btn = screen.getByRole("button", { name: "Accept and continue" });
    expect(btn).toBeDisabled();
    await user.click(screen.getByRole("checkbox"));
    expect(btn).toBeEnabled();
  });

  it("records acceptance and refreshes so the panel can render", async () => {
    const user = userEvent.setup();
    render(<ConsentGate username="alice" existing canDelete />);
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Accept and continue" }));
    expect(h.accept).toHaveBeenCalledWith(true);
    expect(h.refresh).toHaveBeenCalled();
  });

  it("shows the error and does not refresh when recording fails", async () => {
    h.accept.mockResolvedValue({ ok: false, error: "nope" });
    const user = userEvent.setup();
    render(<ConsentGate username="alice" existing canDelete />);
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Accept and continue" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("nope");
    expect(h.refresh).not.toHaveBeenCalled();
  });

  it("offers only: accept, the legal links, contact, and delete account", () => {
    render(<ConsentGate username="alice" existing={false} canDelete />);
    expect(screen.getByRole("link", { name: /Contact the administrator/ })).toHaveAttribute("href", "/contact");
    expect(screen.getByRole("button", { name: /Delete account/ })).toBeTruthy();
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs.every((x) => ["/terms", "/privacy", "/contact"].includes(x ?? ""))).toBe(true);
  });
});
