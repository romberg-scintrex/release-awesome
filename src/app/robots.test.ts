import { describe, it, expect } from "vitest";
import robots from "./robots";
import { PLATFORM } from "@/lib/utils";

describe("robots", () => {
  const r = robots();
  const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;

  it("keeps crawlers out of the API and every admin panel", () => {
    const disallow = ([] as string[]).concat(rule.disallow ?? []);
    for (const p of ["/api/", "/admin", "/*/admin"]) expect(disallow).toContain(p);
  });

  it("does not block portfolios, so their noindex tag can be read", () => {
    const disallow = ([] as string[]).concat(rule.disallow ?? []);
    expect(disallow).not.toContain("/");
    expect(rule.allow).toBe("/");
  });

  it("points at the sitemap on the platform origin", () => {
    expect(r.sitemap).toBe(`${PLATFORM.url}/sitemap.xml`);
  });
});
