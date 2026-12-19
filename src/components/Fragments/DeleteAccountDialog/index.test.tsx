import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const h = vi.hoisted(() => ({ del: vi.fn(), push: vi.fn() }));
vi.mock("@/lib/admin/account", () => ({ deleteOwnAccount: h.del }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: h.push, refresh: vi.fn() }) }));

import { DeleteAccountDialog } from "./index";

beforeEach(() => {
  h.del.mockReset().mockResolvedValue({ ok: true });
  h.push.mockReset();
});

async function open(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /Delete account/ }));
  return screen.getByRole("alertdialog");
}

describe("DeleteAccountDialog", () => {
  it("is closed until asked and states the consequences when open", async () => {
    const user = userEvent.setup();
    render(<DeleteAccountDialog username="alice" available />);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    const dlg = await open(user);
    expect(dlg).toHaveTextContent(/cannot be undone/);
    expect(dlg).toHaveTextContent(/\/alice/);
    expect(dlg).toHaveTextContent(/available to anyone/);
  });

  it("keeps the confirm button disabled until the exact username AND a password are given", async () => {
    const user = userEvent.setup();
    render(<DeleteAccountDialog username="alice" available />);
    await open(user);
    const confirm = screen.getByRole("button", { name: "Delete my account" });
    expect(confirm).toBeDisabled();
    await user.type(screen.getByLabelText(/Type alice/), "alic");
    await user.type(screen.getByLabelText("Your current password"), "pw");
    expect(confirm).toBeDisabled();
    await user.type(screen.getByLabelText(/Type alice/), "e");
    expect(confirm).toBeEnabled();
  });

  it("sends only the typed username and password, then goes to / with the notice flag", async () => {
    const user = userEvent.setup();
    render(<DeleteAccountDialog username="alice" available />);
    await open(user);
    await user.type(screen.getByLabelText(/Type alice/), "alice");
    await user.type(screen.getByLabelText("Your current password"), "secret");
    await user.click(screen.getByRole("button", { name: "Delete my account" }));
    expect(h.del).toHaveBeenCalledWith({ confirmUsername: "alice", password: "secret" });
    expect(h.push).toHaveBeenCalledWith("/?deleted=1");
  });

  it("shows the server's error, stays open and does not navigate", async () => {
    h.del.mockResolvedValue({ ok: false, error: "Incorrect password." });
    const user = userEvent.setup();
    render(<DeleteAccountDialog username="alice" available />);
    await open(user);
    await user.type(screen.getByLabelText(/Type alice/), "alice");
    await user.type(screen.getByLabelText("Your current password"), "bad");
    await user.click(screen.getByRole("button", { name: "Delete my account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect password.");
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(h.push).not.toHaveBeenCalled();
  });

  it("closes on Escape and on Cancel, and returns focus to the opener", async () => {
    const user = userEvent.setup();
    render(<DeleteAccountDialog username="alice" available />);
    await open(user);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("button", { name: /Delete account/ })).toHaveFocus();
    await open(user);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(h.del).not.toHaveBeenCalled();
  });

  it("offers a pointer to /contact, never a delete button, when deletion is unavailable", () => {
    render(<DeleteAccountDialog username="alice" available={false} />);
    expect(screen.queryByRole("button", { name: /Delete account/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Ask the administrator/ })).toHaveAttribute("href", "/contact");
  });
});
