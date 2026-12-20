import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HelpTip } from "./index";

describe("HelpTip", () => {
  it("is closed until asked, and opens on click", async () => {
    render(<HelpTip label="About x">Helpful words</HelpTip>);
    expect(screen.queryByRole("tooltip")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "About x" }));
    expect(screen.getByRole("tooltip")).toHaveTextContent("Helpful words");
  });

  it("opens on keyboard focus, ties the text to the button, and closes on Escape", async () => {
    render(<HelpTip label="About x">Helpful words</HelpTip>);
    await userEvent.tab();
    const btn = screen.getByRole("button", { name: "About x" });
    expect(btn).toHaveFocus();
    const tip = screen.getByRole("tooltip");
    expect(btn).toHaveAttribute("aria-describedby", tip.id);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("opens on hover and closes when the pointer leaves", async () => {
    render(<HelpTip>Hover text</HelpTip>);
    const btn = screen.getByRole("button", { name: "More information" });
    await userEvent.hover(btn);
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
    await userEvent.unhover(btn);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
