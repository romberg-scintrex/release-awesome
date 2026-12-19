import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Profile } from "@/lib/types";

const h = vi.hoisted(() => ({ profile: vi.fn(), count: vi.fn() }));
vi.mock("@/lib/queries-by-user", () => ({
  getProfileByUsername: h.profile,
  getPublishedItemCount: h.count,
}));
// The layout's component imports are irrelevant to metadata.
vi.mock("@/components/Layouts/TenantFooter", () => ({ TenantFooter: () => null }));
vi.mock("@/components/Elements/CommandPalette", () => ({ CommandPalette: () => null }));
vi.mock("@/components/Elements/Providers/ProfileProvider", () => ({ ProfileProvider: () => null }));

import { generateMetadata } from "./layout";

const profile = (over: Partial<Profile> = {}): Profile =>
  ({
    id: "u1",
    username: "alice",
    status: "approved",
    name: "Alice Doe",
    shortName: "",
    role: "",
    university: "",
    location: "",
    email: "alice@example.com",
    description: "",
    social: { github: "", linkedin: "", facebook: "", instagram: "" },
    heroFrontURL: null,
    aboutImageURL: null,
    ...over,
  }) as Profile;

const meta = () => generateMetadata({ children: null, params: Promise.resolve({ username: "alice" }) });

beforeEach(() => {
  h.profile.mockReset();
  h.count.mockReset();
});

describe("tenant layout robots", () => {
  it("noindexes a portfolio with nothing published", async () => {
    h.profile.mockResolvedValue(profile());
    h.count.mockResolvedValue(0);
    expect((await meta()).robots).toEqual({ index: false, follow: false });
  });

  it("noindexes a portfolio that still has the default name", async () => {
    h.profile.mockResolvedValue(profile({ name: "alice" }));
    h.count.mockResolvedValue(3);
    expect((await meta()).robots).toEqual({ index: false, follow: false });
  });

  it("leaves a portfolio with a real name and content indexable", async () => {
    h.profile.mockResolvedValue(profile());
    h.count.mockResolvedValue(2);
    expect((await meta()).robots).toBeUndefined();
  });

  it("does not deindex when the count cannot be read", async () => {
    h.profile.mockResolvedValue(profile());
    h.count.mockResolvedValue(null);
    expect((await meta()).robots).toBeUndefined();
  });

  it("returns nothing for an unknown portfolio, advertising nothing", async () => {
    h.profile.mockResolvedValue(null);
    expect(await meta()).toEqual({});
  });
});
