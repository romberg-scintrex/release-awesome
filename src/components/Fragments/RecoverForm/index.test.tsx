import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const h = vi.hoisted(() => ({
  verifyOtp: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  push: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { verifyOtp: h.verifyOtp, updateUser: h.updateUser, signOut: h.signOut },
  }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: h.push, refresh: vi.fn() }),
}));

import { RecoverForm } from "./index";

beforeEach(() => {
  h.verifyOtp.mockReset().mockResolvedValue({ error: null });
  h.updateUser.mockReset().mockResolvedValue({ error: null });
  h.signOut.mockReset().mockResolvedValue({ error: null });
  h.push.mockReset();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) }),
  );
});

async function toCodeStep(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Email"), "a@b.co");
  await user.click(screen.getByRole("button", { name: "Send code" }));
  await screen.findByLabelText("Code");
}

describe("RecoverForm", () => {
  it("walks email -> code -> new password and ends on the admin entry", async () => {
    const user = userEvent.setup();
    render(<RecoverForm />);
    await toCodeStep(user);

    await user.type(screen.getByLabelText("Code"), "123 456");
    await user.click(screen.getByRole("button", { name: "Verify code" }));
    expect(h.verifyOtp).toHaveBeenCalledWith({ email: "a@b.co", token: "123456", type: "recovery" });

    await user.type(await screen.findByLabelText("New password"), "correct horse");
    await user.type(screen.getByLabelText("Repeat new password"), "correct horse");
    await user.click(screen.getByRole("button", { name: "Save new password" }));

    expect(h.updateUser).toHaveBeenCalledWith({ password: "correct horse" });
    expect(h.signOut).toHaveBeenCalledWith({ scope: "others" });
    expect(h.push).toHaveBeenCalledWith("/admin");
  });

  it("a wrong code stays on the code step and shows an error", async () => {
    h.verifyOtp.mockResolvedValue({ error: { message: "bad" } });
    const user = userEvent.setup();
    render(<RecoverForm />);
    await toCodeStep(user);
    await user.type(screen.getByLabelText("Code"), "000000");
    await user.click(screen.getByRole("button", { name: "Verify code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/wrong or has expired/);
    expect(screen.queryByLabelText("New password")).toBeNull();
    expect(h.updateUser).not.toHaveBeenCalled();
  });

  it("refuses a non-numeric code without calling Supabase", async () => {
    const user = userEvent.setup();
    render(<RecoverForm />);
    await toCodeStep(user);
    await user.type(screen.getByLabelText("Code"), "abc");
    await user.click(screen.getByRole("button", { name: "Verify code" }));
    expect(h.verifyOtp).not.toHaveBeenCalled();
  });

  it("mismatched passwords never reach updateUser", async () => {
    const user = userEvent.setup();
    render(<RecoverForm />);
    await toCodeStep(user);
    await user.type(screen.getByLabelText("Code"), "123456");
    await user.click(screen.getByRole("button", { name: "Verify code" }));
    await user.type(await screen.findByLabelText("New password"), "correct horse");
    await user.type(screen.getByLabelText("Repeat new password"), "different one");
    await user.click(screen.getByRole("button", { name: "Save new password" }));
    expect(h.updateUser).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/do not match/);
  });

  it("does not reveal whether the email has an account", async () => {
    const user = userEvent.setup();
    render(<RecoverForm />);
    await toCodeStep(user);
    expect(screen.getByText(/If a\*\*\*@b\.co has an account/)).toBeTruthy();
  });
});
