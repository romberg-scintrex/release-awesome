import { ImageResponse } from "next/og";
import { getProfileByUsername } from "@/lib/queries-by-user";
import { PLATFORM } from "@/lib/utils";

/**
 * The link-preview card for a tenant's portfolio: their own name and role over
 * the platform's styling. Used whenever the tenant has set no image of their
 * own (see lib/tenant-meta.ts), by `/:username` and every page below it.
 *
 * An unknown or suspended username gets the platform's own neutral card, with
 * the same size and status as a real one, so a preview cannot be used to find
 * out which usernames exist or are suspended - the same rule as the metadata.
 */
export const alt = "Portfolio preview";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 60;

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const profile = await getProfileByUsername(username);

  const name = profile ? clip(profile.name, 70) : PLATFORM.name;
  const role = profile ? clip(profile.role?.trim() ?? "", 90) : "";
  const host = PLATFORM.url.replace(/^https?:\/\//, "");
  const address = profile ? `${host}/${profile.username}` : host;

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
        <div style={{ display: "flex", fontSize: 26, color: "#a78bfa", letterSpacing: 4, textTransform: "uppercase" }}>
          {PLATFORM.name}
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontSize: name.length > 28 ? 64 : 92,
              fontWeight: 800,
              color: "#ffffff",
              lineHeight: 1.05,
              letterSpacing: -2,
            }}
          >
            {name}
          </div>
          {role && (
            <div style={{ display: "flex", fontSize: 42, color: "#cbd5e1", marginTop: 20 }}>{role}</div>
          )}
        </div>

        <div style={{ display: "flex", fontSize: 30, color: "#94a3b8" }}>{address}</div>
      </div>
    ),
    { ...size },
  );
}
