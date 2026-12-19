import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  isEmail,
  validatePassword,
  normalizeOtp,
  isOtpShape,
  maskEmail,
  PASSWORD_MIN,
  PASSWORD_MAX,
} from "./credentials";

describe("validatePassword", () => {
  it("accepts the boundaries and rejects outside them", () => {
    expect(validatePassword("a".repeat(PASSWORD_MIN))).toBeNull();
    expect(validatePassword("a".repeat(PASSWORD_MAX))).toBeNull();
    expect(validatePassword("a".repeat(PASSWORD_MIN - 1))).not.toBeNull();
    expect(validatePassword("a".repeat(PASSWORD_MAX + 1))).not.toBeNull();
  });
});

describe("OTP", () => {
  it("normalises pasted codes", () => {
    expect(normalizeOtp(" 123 456 ")).toBe("123456");
    expect(normalizeOtp("123-456")).toBe("123456");
  });
  it("accepts 6-10 digits only", () => {
    expect(isOtpShape("123456")).toBe(true);
    expect(isOtpShape("1234567890")).toBe(true);
    expect(isOtpShape("12345")).toBe(false);
    expect(isOtpShape("12345678901")).toBe(false);
    expect(isOtpShape("12345a")).toBe(false);
    expect(isOtpShape("")).toBe(false);
  });
  it("property: any digit string of valid length is accepted, any with a letter is not", () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[0-9]{6,10}$/), (s) => isOtpShape(s)),
    );
    fc.assert(
      fc.property(fc.stringMatching(/^[0-9]{3}[a-z][0-9]{3}$/), (s) => !isOtpShape(s)),
    );
  });
});

describe("isEmail / maskEmail", () => {
  it("validates shape and length", () => {
    expect(isEmail("a@b.co")).toBe(true);
    expect(isEmail("a b@c.co")).toBe(false);
    expect(isEmail("nope")).toBe(false);
    expect(isEmail(`${"a".repeat(200)}@b.co`)).toBe(false);
  });
  it("masks the local part and keeps the domain", () => {
    expect(maskEmail("jane.doe@example.com")).toBe("j***@example.com");
    expect(maskEmail("garbage")).toBe("your email");
  });
});
