import { ImageResponse } from "next/og";
import { PLATFORM } from "@/lib/utils";

/**
 * The platform's own link-preview card, used by the homepage and every platform
 * page. It is NOT any person's: this file sits at the root, so Next applies it to
 * every route below that does not define its own, and tenant portfolios do
 * (`(portfolio)/[username]/(site)/opengraph-image.tsx`). It used to carry the
 * operator's name and job title, which every new tenant's shared link inherited.
 */
export const alt = `${PLATFORM.name} - claim a username, get a portfolio`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #0a0812 0%, #1c162b 60%, #2a1a45 100%)",
          padding: "80px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 26, color: "#a78bfa", letterSpacing: 6, textTransform: "uppercase" }}>
          {PLATFORM.url.replace(/^https?:\/\//, "")}
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontSize: 92,
              fontWeight: 800,
              color: "#ffffff",
              lineHeight: 1.02,
              letterSpacing: -2,
            }}
          >
            {PLATFORM.name}
          </div>
          <div style={{ display: "flex", fontSize: 40, color: "#cbd5e1", marginTop: 20 }}>
            Claim a username. Get a portfolio.
          </div>
        </div>

        <div style={{ display: "flex", fontSize: 28, color: "#94a3b8" }}>
          Projects, writing and a blog, from an admin panel that is yours alone.
        </div>
      </div>
    ),
    { ...size },
  );
}
