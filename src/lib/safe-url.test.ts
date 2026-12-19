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
