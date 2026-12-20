import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AboutEntries } from "./index";
import type { AboutEntry } from "@/lib/types";

const e = (o: Partial<AboutEntry>): AboutEntry => ({
  id: o.title ?? "x",
  kind: "experience",
  title: "Role",
  organization: "",
  location: "",
  startYear: 2020,
  endYear: 2022,
  current: false,
  description: "",
  published: true,
  ...o,
});

describe("AboutEntries", () => {
  it("renders nothing when there is no published entry", () => {
    const { container } = render(<AboutEntries entries={[]} />);
    expect(container).toBeEmptyDOMElement();
    const drafts = render(<AboutEntries entries={[e({ published: false })]} />);
    expect(drafts.container).toBeEmptyDOMElement();
  });

  it("shows only the groups that have something, with no empty heading", () => {
    render(<AboutEntries entries={[e({ title: "Engineer", organization: "Acme" })]} />);
    expect(screen.getByRole("heading", { name: "Experience" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Education" })).toBeNull();
    expect(screen.getByText("Engineer")).toBeInTheDocument();
    expect(screen.getByText("Acme")).toBeInTheDocument();
  });

  it("shows both groups, newest first, with the period", () => {
    render(
      <AboutEntries
        entries={[
          e({ title: "Old job", startYear: 2010, endYear: 2012 }),
          e({ title: "Current job", startYear: 2022, current: true, endYear: null }),
          e({ kind: "education", title: "BSc", startYear: 2014, endYear: 2018 }),
        ]}
      />,
    );
    expect(screen.getByRole("heading", { name: "Education" })).toBeInTheDocument();
    const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(["Current job", "Old job", "BSc"]);
    expect(screen.getByText("2022 - Present")).toBeInTheDocument();
    expect(screen.getByText("2014 - 2018")).toBeInTheDocument();
  });

  it("never renders a draft, and renders text as text rather than markup", () => {
    render(
      <AboutEntries
        entries={[
          e({ title: "Visible", description: "<img src=x onerror=alert(1)>" }),
          e({ title: "Hidden draft", published: false }),
        ]}
      />,
    );
    expect(screen.queryByText("Hidden draft")).toBeNull();
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
  });
});
