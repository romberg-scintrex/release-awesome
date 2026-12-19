import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { needsConsent } from "./consent";
import { CONSENT_VERSION } from "./legal";

describe("needsConsent", () => {
  it("is false only for the current version", () => {
    expect(needsConsent({ consentVersion: CONSENT_VERSION })).toBe(false);
  });
  it("is true for no consent, an older, a newer, or a malformed version", () => {
    expect(needsConsent({ consentVersion: null })).toBe(true);
    expect(needsConsent({ consentVersion: "2020-01-01" })).toBe(true);
    expect(needsConsent({ consentVersion: "2999-01-01" })).toBe(true);
    expect(needsConsent({ consentVersion: "" })).toBe(true);
  });
  it("property: any value other than the current version needs consent", () => {
    fc.assert(
      fc.property(fc.option(fc.string(), { nil: null }), (v) =>
        v === CONSENT_VERSION ? true : needsConsent({ consentVersion: v }),
      ),
    );
  });
});
