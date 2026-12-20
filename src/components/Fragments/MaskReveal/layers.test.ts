/**
 * Regression guard for the two desktop hero layers.
 *
 * MaskReveal needs WebGL, which jsdom does not have, so this reads the source:
 * crude, but it pins the two defects that shipped - the layers were swapped, and
 * the back layer was framed by the front layer's size - without a GPU.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const src = readFileSync("src/components/Fragments/MaskReveal/index.tsx", "utf8");

describe("desktop hero layers", () => {
  it("shows the FRONT layer at rest and reveals the BACK layer on hover", () => {
    expect(src).toContain("mix(front, back, mask)");
    expect(src).not.toContain("mix(back, front, mask)");
  });

  it("gives each layer its own image size, so neither follows the other", () => {
    expect(src).toContain("uniform vec2 uBackImageResolution;");
    expect(src).toContain("uniform vec2 uFrontImageResolution;");
    // The old single, shared uniform must not come back.
    expect(src).not.toMatch(/\buImageResolution\b/);
    expect(src).toContain("getUv(vUv, uResolution, uBackImageResolution)");
    expect(src).toContain("getUv(vUv, uResolution, uFrontImageResolution)");
  });

  it("each texture reports its size to its own uniform", () => {
    expect(src).toContain("textureLoader.load(heroBackURL, onImageLoad('uBackImageResolution'))");
    expect(src).toContain("textureLoader.load(heroFrontURL, onImageLoad('uFrontImageResolution'))");
  });
});
