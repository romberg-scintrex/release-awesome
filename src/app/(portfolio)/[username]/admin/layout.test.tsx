import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { CONSENT_VERSION } from "@/lib/legal";

const h = vi.hoisted(() => ({ own: vi.fn() }));
vi.mock("@/lib/supabase/config", () => ({ isSupabaseConfigured: true }));
vi.mock("@/lib/admin/session", () => ({ requireOwnProfile: h.own }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/app/admin/action", () => ({ signOut: vi.fn() }));
vi.mock("@/components/Layouts/AdminNavbar", () => ({ NavbarAdmin: () => <nav>NAV</nav> }));
vi.mock("@/components/Fragments/AdminTour", () => ({ AdminTour: () => <button>Guide</button> }));
vi.mock("@/components/Fragments/ConsentGate", () => ({ ConsentGate: () => <div>GATE</div> }));

import AdminLayout from "./layout";

const alice = (consentVersion: string | null) => ({
  id: "u",
  username: "alice",
  status: "approved",
  email: "a@b.co",
  consentVersion,
});

async function renderLayout() {
  const el = await AdminLayout({
    children: <div>PAGE CONTENT</div>,
    params: Promise.resolve({ username: "alice" }),
  });
  render(el);
}

beforeEach(() => h.own.mockReset());

describe("admin layout consent gate", () => {
  it.each([null, "2020-01-01"])("shows only the prompt when consent_version is %j", async (v) => {
    h.own.mockResolvedValue(alice(v));
    await renderLayout();
    expect(screen.getByText("GATE")).toBeTruthy();
    expect(screen.queryByText("PAGE CONTENT")).toBeNull();
    expect(screen.queryByText("NAV")).toBeNull();
    expect(screen.getByRole("button", { name: /Sign out/ })).toBeTruthy();
    // No tour on the consent prompt: it would point at a panel that is not mounted.
    expect(screen.queryByRole("button", { name: "Guide" })).toBeNull();
  });

  it("renders the panel when the current terms are accepted", async () => {
    h.own.mockResolvedValue(alice(CONSENT_VERSION));
    await renderLayout();
    expect(screen.getByText("PAGE CONTENT")).toBeTruthy();
    expect(screen.queryByText("GATE")).toBeNull();
    expect(screen.getByRole("button", { name: "Guide" })).toBeTruthy();
  });
});
