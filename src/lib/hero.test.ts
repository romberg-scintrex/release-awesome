import { describe, it, expect } from "vitest";
import {
  blogsToSlides,
  hasWebGlHero,
  heroCv,
  heroMarquee,
  heroMobileImage,
  heroRoles,
  heroSocials,
} from "./hero";
import { paletteContact } from "./palette";
import type { BlogPost, Profile } from "./types";

function profile(over: Partial<Profile> = {}): Profile {
  return {
    id: "p-1",
    username: "alice",
    name: "Alice Example",
    role: "",
    university: "",
    location: "",
    email: "",
    cvURL: null,
    heroBackURL: null,
    heroFrontURL: null,
    heroMobileURL: null,
    social: { github: "", linkedin: "", facebook: "", instagram: "" },
    ...over,
  } as unknown as Profile;
}

// The platform owner's identity; none of it may appear in a tenant's hero.
const OWNER = ["Gregorius", "YUDHANA", "dimasyudhana", "GOLANG", "/images/p2", "/images/p3", "/cv.pdf"];

function noOwner(value: unknown) {
  const text = JSON.stringify(value);
  for (const o of OWNER) expect(text).not.toContain(o);
}

describe("hero helpers with an empty profile", () => {
  const p = profile();
  it("produce nothing that belongs to anyone else", () => {
    noOwner(heroRoles(p));
    noOwner(heroMarquee(p));
    noOwner(heroSocials(p));
    noOwner(paletteContact(p));
    expect(heroCv(p)).toBeNull();
    expect(heroMobileImage(p)).toBeNull();
    expect(hasWebGlHero(p)).toBe(false);
  });
  it("derive the marquee from the tenant's own name", () => {
    expect(heroMarquee(p).line1).toBe("ALICE EXAMPLE");
  });
  it("fall back to the username, not another name", () => {
    expect(heroMarquee(profile({ name: "" })).line1).toBe("ALICE");
  });
});

describe("heroRoles", () => {
  it("splits on common separators and trims", () => {
    expect(heroRoles({ role: "Backend Engineer / Writer · Speaker" })).toEqual([
      "Backend Engineer",
      "Writer",
      "Speaker",
    ]);
  });
  it("is empty for an empty role", () => {
    expect(heroRoles({ role: "" })).toEqual([]);
    expect(heroRoles({ role: " / , " })).toEqual([]);
  });
  it("caps at five", () => {
    expect(heroRoles({ role: "a,b,c,d,e,f,g" })).toHaveLength(5);
  });
});

describe("hasWebGlHero", () => {
  it("needs both layers", () => {
    expect(hasWebGlHero(profile({ heroBackURL: "https://x.test/a.webp" }))).toBe(false);
    expect(
      hasWebGlHero(profile({ heroBackURL: "https://x.test/a.webp", heroFrontURL: "https://x.test/b.webp" })),
    ).toBe(true);
  });
  it("rejects non-http layers", () => {
    expect(hasWebGlHero(profile({ heroBackURL: "javascript:1", heroFrontURL: "https://x.test/b.webp" }))).toBe(false);
  });
});

describe("heroSocials and paletteContact", () => {
  it("keep only safe, set links, in order", () => {
    const p = profile({
      email: "alice@example.com",
      cvURL: "https://x.test/cv.pdf",
      social: {
        github: "https://github.com/alice",
        linkedin: "javascript:alert(1)",
        facebook: "",
        instagram: "https://instagram.com/alice",
      },
    });
    expect(heroSocials(p).map((s) => s.key)).toEqual(["github", "instagram"]);
    const c = paletteContact(p);
    expect(c.email).toBe("alice@example.com");
    expect(c.cvURL).toBe("https://x.test/cv.pdf");
    expect(c.social.map((s) => s.key)).toEqual(["github", "instagram"]);
  });
});

describe("blogsToSlides", () => {
  const post = (over: Partial<BlogPost>): BlogPost =>
    ({
      id: "b1",
      slug: "hello",
      title: "Hello",
      summary: "A post",
      coverUrl: "https://x.test/c.jpg",
      published: true,
      ...over,
    }) as BlogPost;

  it("is empty for no posts, so the section can be omitted", () => {
    expect(blogsToSlides("alice", [])).toEqual([]);
  });
  it("links each slide under the tenant's own path", () => {
    expect(blogsToSlides("alice", [post({})])[0].href).toBe("/alice/blog/hello");
  });
  it("skips drafts and posts with no usable cover", () => {
    const out = blogsToSlides("alice", [
      post({ id: "d", published: false }),
      post({ id: "n", coverUrl: null }),
      post({ id: "j", coverUrl: "javascript:1" }),
      post({ id: "ok" }),
    ]);
    expect(out.map((s) => s.id)).toEqual(["ok"]);
  });
});
