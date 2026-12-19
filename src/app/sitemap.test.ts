import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Profile } from "@/lib/types";

const h = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock("@/lib/queries-by-user", () => ({ getIndexableProfiles: h.list }));

import sitemap from "./sitemap";
import { PLATFORM } from "@/lib/utils";

const prof = (username: string): Profile =>
  ({ username, updatedAt: "2026-12-01T00:00:00Z" }) as Profile;

beforeEach(() => h.list.mockReset());

describe("sitemap", () => {
  it("lists the platform pages even with no tenants", async () => {
    h.list.mockResolvedValue([]);
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(PLATFORM.url);
    expect(urls).toContain(`${PLATFORM.url}/terms`);
    expect(urls).toContain(`${PLATFORM.url}/releases`);
  });

  it("lists an indexable portfolio, its blog index and its posts", async () => {
    h.list.mockResolvedValue([{ profile: prof("alice"), posts: [{ slug: "hello", at: null }] }]);
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(`${PLATFORM.url}/alice`);
    expect(urls).toContain(`${PLATFORM.url}/alice/blog`);
    expect(urls).toContain(`${PLATFORM.url}/alice/blog/hello`);
  });

  it("omits the blog index when there are no posts", async () => {
    h.list.mockResolvedValue([{ profile: prof("bob"), posts: [] }]);
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(`${PLATFORM.url}/bob`);
    expect(urls).not.toContain(`${PLATFORM.url}/bob/blog`);
  });

  it("never lists an admin path", async () => {
    h.list.mockResolvedValue([{ profile: prof("alice"), posts: [] }]);
    expect((await sitemap()).some((e) => /\/admin/.test(e.url))).toBe(false);
  });
});
