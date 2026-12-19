import { describe, it, expect } from "vitest";
import { safeEmail, safeHttpUrl } from "./safe-url";

describe("safeHttpUrl", () => {
  it("accepts http and https", () => {
    expect(safeHttpUrl("https://github.com/alice")).toBe("https://github.com/alice");
    expect(safeHttpUrl(" http://example.com ")).toBe("http://example.com/");
  });
  it.each(["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,<script>", "vbscript:x", "//evil.example", "github.com/alice", "", "   "])(
    "drops %j",
    (v) => expect(safeHttpUrl(v)).toBeNull(),
  );
  it("drops null and undefined", () => {
    expect(safeHttpUrl(null)).toBeNull();
    expect(safeHttpUrl(undefined)).toBeNull();
  });
});

describe("safeEmail", () => {
  it("accepts a plain address", () => {
    expect(safeEmail("alice@example.com")).toBe("alice@example.com");
  });
  it.each(["a@b.co?bcc=evil@x.com", "a@b.co&x=1", "not-an-email", "a b@c.com", "", "a@b"])("drops %j", (v) =>
    expect(safeEmail(v)).toBeNull(),
  );
});

import { safeHref } from "./safe-url";

describe("safeHref", () => {
  it.each([
    ["https://a.test/x", true],
    ["/projects", true],
    ["#timeline", true],
    ["javascript:alert(1)", false],
    ["//evil.test", false],
    ["/a\\b", false],
    ["#a b", false],
    ["data:text/html,x", false],
    ["", false],
  ])("%j -> safe=%s", (v, safe) => {
    expect(safeHref(v) !== null).toBe(safe);
  });
  it("rejects control characters", () => {
    expect(safeHref("/a\nb")).toBeNull();
  });
});
