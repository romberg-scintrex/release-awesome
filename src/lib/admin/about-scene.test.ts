import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { validateAboutScene, MAX_ABOUT_SCENES } from "./about-scene";
import type { AboutSceneInput } from "./types";

const ok: AboutSceneInput = {
  sceneOrder: 1,
  badgeText: "",
  titlePrimary: "Hello",
  titleHighlight: "",
  description: "",
  textPosition: "left",
  bgKineticText: "",
  buttonLabel: "",
  buttonUrl: "",
  published: true,
};

describe("validateAboutScene", () => {
  it("accepts a minimal scene and nulls the empty optional fields", () => {
    const r = validateAboutScene(ok);
    expect(r.ok && r.value).toMatchObject({
      title_primary: "Hello",
      badge_text: null,
      title_highlight: null,
      bg_kinetic_text: null,
      button_label: null,
      button_url: null,
    });
  });

  it("requires a title", () => {
    expect(validateAboutScene({ ...ok, titlePrimary: "   " }).ok).toBe(false);
  });

  it.each([0, 4, 1.5, NaN, -1])("rejects position %s", (n) => {
    expect(validateAboutScene({ ...ok, sceneOrder: n }).ok).toBe(false);
  });
  it("accepts every position up to the maximum", () => {
    for (let i = 1; i <= MAX_ABOUT_SCENES; i++) expect(validateAboutScene({ ...ok, sceneOrder: i }).ok).toBe(true);
  });

  it("a button needs both parts", () => {
    expect(validateAboutScene({ ...ok, buttonLabel: "Go" }).ok).toBe(false);
    expect(validateAboutScene({ ...ok, buttonUrl: "/x" }).ok).toBe(false);
    expect(validateAboutScene({ ...ok, buttonLabel: "Go", buttonUrl: "/projects" }).ok).toBe(true);
  });

  it.each(["javascript:alert(1)", "data:text/html,x", "//evil.test", "/a\\b", "ftp://x.test", "plain words"])(
    "refuses the unsafe link %j",
    (url) => {
      expect(validateAboutScene({ ...ok, buttonLabel: "Go", buttonUrl: url }).ok).toBe(false);
    },
  );
  it.each(["https://x.test/a", "/projects", "#timeline"])("accepts the safe link %j", (url) => {
    const r = validateAboutScene({ ...ok, buttonLabel: "Go", buttonUrl: url });
    expect(r.ok).toBe(true);
  });

  it("enforces length limits", () => {
    expect(validateAboutScene({ ...ok, titlePrimary: "x".repeat(121) }).ok).toBe(false);
    expect(validateAboutScene({ ...ok, description: "x".repeat(601) }).ok).toBe(false);
  });

  it("property: the stored link is always safe or null", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (url) => {
        const r = validateAboutScene({ ...ok, buttonLabel: "Go", buttonUrl: url });
        if (!r.ok) return true;
        const u = r.value.button_url;
        return u === null || /^(https?:\/\/|\/(?!\/)|#)/.test(u);
      }),
    );
  });

  it("ignores a non-string payload instead of throwing", () => {
    const r = validateAboutScene({ ...ok, titlePrimary: 5 as never });
    expect(r.ok).toBe(false);
  });
});
