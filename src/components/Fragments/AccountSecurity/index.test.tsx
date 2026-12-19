import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const h = vi.hoisted(() => ({
  reauthenticate: vi.fn(),
  updateUser: vi.fn(),
  verifyOtp: vi.fn(),
  getUser: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: h }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { ChangeEmail, ChangePassword } from "./index";

beforeEach(() => {
  for (const f of Object.values(h)) f.mockReset();
  h.reauthenticate.mockResolvedValue({ error: null });
  h.updateUser.mockResolvedValue({ error: null });
  h.verifyOtp.mockResolvedValue({ error: null });
  h.getUser.mockResolvedValue({ data: { user: { email: "new@x.co", new_email: null } } });
  h.signOut.mockResolvedValue({ error: null });
});

describe("ChangePassword", () => {
  it("cannot set a password before a code is requested", () => {
    render(<ChangePassword email="a@b.co" />);
    expect(screen.queryByLabelText("New password")).toBeNull();
  });

  it("sends the emailed code as the nonce and signs out other sessions", async () => {
    const user = userEvent.setup();
    render(<ChangePassword email="a@b.co" />);
    await user.click(screen.getByRole("button", { name: /Send code/ }));
    expect(h.reauthenticate).toHaveBeenCalled();

    await user.type(await screen.findByLabelText("Code from email"), "654321");
    await user.type(screen.getByLabelText("New password"), "correct horse");
    await user.type(screen.getByLabelText("Repeat new password"), "correct horse");
    await user.click(screen.getByRole("button", { name: "Change password" }));

    expect(h.updateUser).toHaveBeenCalledWith({ password: "correct horse", nonce: "654321" });
    expect(h.signOut).toHaveBeenCalledWith({ scope: "others" });
    expect(await screen.findByRole("status")).toHaveTextContent(/Password changed/);
  });

  it("without a numeric code nothing is sent", async () => {
    const user = userEvent.setup();
    render(<ChangePassword email="a@b.co" />);
    await user.click(screen.getByRole("button", { name: /Send code/ }));
    await user.type(await screen.findByLabelText("New password"), "correct horse");
    await user.type(screen.getByLabelText("Repeat new password"), "correct horse");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(h.updateUser).not.toHaveBeenCalled();
  });
});

describe("ChangeEmail", () => {
  async function request(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText("New email"), "new@x.co");
    await user.click(screen.getByRole("button", { name: /Send codes/ }));
    await screen.findByLabelText("Code from email");
  }

  it("refuses the address it already has", async () => {
    const user = userEvent.setup();
    render(<ChangeEmail email="a@b.co" />);
    await user.type(screen.getByLabelText("New email"), "A@B.co");
    await user.click(screen.getByRole("button", { name: /Send codes/ }));
    expect(h.updateUser).not.toHaveBeenCalled();
  });

  it("completes when one code is enough", async () => {
    const user = userEvent.setup();
    render(<ChangeEmail email="a@b.co" />);
    await request(user);
    expect(h.updateUser).toHaveBeenCalledWith({ email: "new@x.co" });
    await user.type(screen.getByLabelText("Code from email"), "111111");
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(h.verifyOtp).toHaveBeenCalledWith({ email: "new@x.co", token: "111111", type: "email_change" });
    expect(await screen.findByText(/Email changed to new@x.co/)).toBeTruthy();
  });

  it("asks for the second code while the change is still pending", async () => {
    h.getUser.mockResolvedValue({ data: { user: { email: "a@b.co", new_email: "new@x.co" } } });
    const user = userEvent.setup();
    render(<ChangeEmail email="a@b.co" />);
    await request(user);
    await user.type(screen.getByLabelText("Code from email"), "111111");
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(await screen.findByText(/other address/)).toBeTruthy();
    expect(screen.queryByText(/Email changed to/)).toBeNull();
  });

  it("falls back to the current address when the code belongs to it", async () => {
    h.verifyOtp
      .mockResolvedValueOnce({ error: { message: "no" } })
      .mockResolvedValueOnce({ error: null });
    const user = userEvent.setup();
    render(<ChangeEmail email="a@b.co" />);
    await request(user);
    await user.type(screen.getByLabelText("Code from email"), "222222");
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(h.verifyOtp).toHaveBeenNthCalledWith(2, { email: "a@b.co", token: "222222", type: "email_change" });
  });

  it("a wrong code shows an error and does not claim success", async () => {
    h.verifyOtp.mockResolvedValue({ error: { message: "no" } });
    const user = userEvent.setup();
    render(<ChangeEmail email="a@b.co" />);
    await request(user);
    await user.type(screen.getByLabelText("Code from email"), "333333");
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/wrong or has expired/);
    expect(screen.queryByText(/Email changed/)).toBeNull();
  });
});
