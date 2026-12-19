import type { MetadataRoute } from "next";
import { PLATFORM } from "@/lib/utils";

/**
 * Crawl rules. Empty portfolios are NOT blocked here on purpose: they carry a
 * `noindex` meta tag, and a crawler can only obey a tag it is allowed to fetch.
 * What is blocked is what is never public content: the API and every admin
 * panel (`/admin` and `/:username/admin`, which also need a session).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin", "/*/admin", "/login"],
      },
    ],
    sitemap: `${PLATFORM.url}/sitemap.xml`,
    host: PLATFORM.url,
  };
}
