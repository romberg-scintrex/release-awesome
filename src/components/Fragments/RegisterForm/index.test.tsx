import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RegisterForm } from ".";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockResolvedValue({ json: async () => ({ ok: false, error: "stop here" }) });
  vi.stubGlobal("fetch", fetchMock);
});

function fill() {
  fireEvent.change(screen.getByLabelText("Username"), { target: { value: "alice" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "a-good-password" } });
}

describe("RegisterForm consent", () => {
  it("starts unticked, with submit disabled", () => {
    render(<RegisterForm />);
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(screen.getByRole("button", { name: /create account/i })).toBeDisabled();
  });

  it("enables submit only once consent is ticked, and un-ticking disables it again", () => {
    render(<RegisterForm />);
    const box = screen.getByRole("checkbox");
    const button = screen.getByRole("button", { name: /create account/i });
    fireEvent.click(box);
    expect(button).toBeEnabled();
    fireEvent.click(box);
    expect(button).toBeDisabled();
  });

  it("links the consent text to Terms, Privacy and Contact", () => {
    render(<RegisterForm />);
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining(["/terms", "/privacy", "/contact"]));
  });

  it("sends consent: true when ticked", async () => {
    render(<RegisterForm />);
    fill();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.consent).toBe(true);
  });

  it("does not call the API when submitted without consent (Enter key, scripted submit)", () => {
    const { container } = render(<RegisterForm />);
    fill();
    fireEvent.submit(container.querySelector("form")!);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/Terms and Privacy/);
  });
});
