import { describe, it, expect } from "vitest";
import { CONSENT_VERSION } from "./legal";

describe("CONSENT_VERSION", () => {
  it("has the shape handle_new_user() requires (migration 0009)", () => {
    // The database refuses any other shape, so a malformed constant would make
    // every registration fail with CONSENT_REQUIRED.
    expect(CONSENT_VERSION).toMatch(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/);
  });
});
