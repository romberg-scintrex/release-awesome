import { describe, it, expect } from "vitest";
import fc from "fast-check";
import type { Profile } from "@/lib/types";
import { PLATFORM, SITE } from "@/lib/utils";
import {
  tenantDescription,
  tenantHeadline,
  tenantImage,
  tenantOpenGraph,
  tenantPersonLd,
  tenantUrl,
} from "./tenant-meta";

const base: Profile = {
  id: "u",
  username: "alice",
  status: "approved",
  name: "Alice Doe",
  shortName: "Al",
  role: "",
  university: "",
  location: "",
  email: "",
  description: "",
  social: { github: "", linkedin: "", facebook: "", instagram: "" },
  heroBackURL: null,
  heroFrontURL: null,
  heroMobileURL: null,
  aboutImageURL: null,
  cvURL: null,
  createdAt: "",
  updatedAt: "",
};

/** Everything of the operator's that must never appear for another tenant. */
const OWNER_STRINGS = [
  SITE.name,
  SITE.shortName,
  SITE.role,
  SITE.university,
  SITE.location,
  SITE.email,
  SITE.description,
  SITE.social.github,
  SITE.social.linkedin,
];

describe("tenant metadata", () => {
  it("an empty profile has no image", () => {
    expect(tenantImage(base)).toBeNull();
  });

  it("an empty profile yields no role, no image and no owner words anywhere", () => {
    const all = JSON.stringify([
      tenantHeadline(base),
      tenantDescription(base),
      tenantOpenGraph(base, { url: tenantUrl("alice"), title: "t", description: tenantDescription(base) }),
      tenantPersonLd(base),
    ]);
    for (const s of OWNER_STRINGS) expect(all).not.toContain(s);
    expect(all).not.toContain("null");
    expect(all).not.toContain("undefined");
  });

  it("headline omits a missing role instead of printing one", () => {
    expect(tenantHeadline(base)).toBe("Alice Doe");
    expect(tenantHeadline({ ...base, role: "  Designer " })).toBe("Alice Doe – Designer");
  });

  it("description falls back to a neutral sentence about the platform", () => {
    expect(tenantDescription(base)).toBe(`Alice Doe's portfolio on ${PLATFORM.name}.`);
    expect(tenantDescription({ ...base, description: " Hello " })).toBe("Hello");
  });

  it("uses only the tenant's own image, and only if it is a real http(s) URL", () => {
    expect(tenantImage({ heroFrontURL: "https://x.test/a.png", aboutImageURL: null })).toBe("https://x.test/a.png");
    expect(tenantImage({ heroFrontURL: "javascript:alert(1)", aboutImageURL: "https://x.test/b.png" })).toBe(
      "https://x.test/b.png",
    );
    expect(tenantImage({ heroFrontURL: "javascript:alert(1)", aboutImageURL: "data:text/html,x" })).toBeNull();
  });

  it("openGraph carries images only when the tenant has one", () => {
    const o = (p: Profile) => tenantOpenGraph(p, { url: "u", title: "t", description: "d" });
    expect("images" in o(base)).toBe(false);
    expect(o({ ...base, heroFrontURL: "https://x.test/a.png" }).images).toEqual([{ url: "https://x.test/a.png" }]);
  });

  it("builds URLs on the platform origin", () => {
    expect(tenantUrl("alice", "/blog")).toBe(`${PLATFORM.url}/alice/blog`);
  });

  it("Person JSON-LD drops unsafe links and a malformed email", () => {
    const ld = tenantPersonLd({
      ...base,
      email: "a@b.co?bcc=evil@x.co",
      social: { github: "javascript:alert(1)", linkedin: "https://linkedin.com/in/a", facebook: "", instagram: "ftp://x" },
    });
    expect(ld.email).toBeUndefined();
    expect(ld.sameAs).toHaveLength(1);
    expect(ld.sameAs?.[0]).toContain("linkedin.com");
  });

  it("property: no field of any profile makes the output mention the owner", () => {
    const s = fc.string({ maxLength: 20 }).filter((v) => !OWNER_STRINGS.some((o) => v.includes(o)));
    fc.assert(
      fc.property(s, s, s, (name, role, description) => {
        const p = { ...base, name: name || "x", role, description };
        const all = JSON.stringify([tenantHeadline(p), tenantDescription(p), tenantPersonLd(p)]);
        return !OWNER_STRINGS.some((o) => all.includes(o));
      }),
    );
  });
});
