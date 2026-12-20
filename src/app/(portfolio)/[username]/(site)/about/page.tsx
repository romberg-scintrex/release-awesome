import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScrollyTelling } from "@/components/Fragments/ScrollyTelling";
import { AboutEntries } from "@/components/Fragments/AboutEntries";
import { safeHttpUrl } from "@/lib/safe-url";
import {
  tenantDescription,
  tenantOpenGraph,
  tenantUrl,
} from "@/lib/tenant-meta";
import { getProfileByUsername, getAboutScenesByUsername, getAboutEntriesByUsername } from "@/lib/queries-by-user";

export const revalidate = 60;

type PageProps = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfileByUsername(username);
  if (!profile) return {};

  const url = tenantUrl(username, "/about");
  const description = tenantDescription(profile);

  return {
    title: "About",
    description,
    openGraph: tenantOpenGraph(profile, { url, title: `About – ${profile.name}`, description }),
    alternates: {
      canonical: url,
    },
  };
}

export default async function UserAboutPage({ params }: PageProps) {
  const { username } = await params;

  const [profile, scenes, entries] = await Promise.all([
    getProfileByUsername(username),
    getAboutScenesByUsername(username),
    getAboutEntriesByUsername(username),
  ]);

  if (!profile) notFound();

  // Only the tenant's own picture. There is deliberately no default: a stock
  // fallback here used to be the platform operator's photograph, shown as every
  // tenant's portrait.
  const avatarUrl = safeHttpUrl(profile.aboutImageURL) ?? undefined;

  if (scenes.length === 0 && entries.length === 0) {
    // The owner has written no story yet. Say so plainly rather than render the
    // scroll scene empty, and never fill the gap with anyone else's content.
    return (
      <div className="container flex min-h-[60vh] max-w-2xl flex-col justify-center py-28 text-center">
        <h1 className="font-display text-3xl font-semibold tracking-tight">About {profile.name}</h1>
        <p className="mt-4 text-[rgb(var(--muted))]">
          {profile.description.trim() || `${profile.name} hasn't written their story yet.`}
        </p>
      </div>
    );
  }

  return (
    <>
      {scenes.length > 0 ? (
        <ScrollyTelling
          scenes={scenes}
          avatarUrl={avatarUrl}
          portraitName={profile.shortName || profile.name}
          portraitRole={(profile.role.trim().split(" ")[0] ?? "").toUpperCase()}
          portraitTag={profile.university}
          portraitChip={profile.location}
        />
      ) : (
        // Section 1 is empty but section 2 is not: a plain heading, then the list.
        <div className="container max-w-2xl pt-28 text-center">
          <h1 className="font-display text-3xl font-semibold tracking-tight">About {profile.name}</h1>
          {profile.description.trim() && (
            <p className="mt-4 text-[rgb(var(--muted))]">{profile.description.trim()}</p>
          )}
        </div>
      )}
      {/* Section 2 appears only when the owner has published an entry in it. */}
      <AboutEntries entries={entries} />
    </>
  );
}
