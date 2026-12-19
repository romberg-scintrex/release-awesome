import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { TenantFooter } from "@/components/Layouts/TenantFooter";
import { CommandPalette } from "@/components/Elements/CommandPalette";
import { paletteContact } from "@/lib/palette";
import { ProfileProvider } from "@/components/Elements/Providers/ProfileProvider";
import { getProfileByUsername, getPublishedItemCount } from "@/lib/queries-by-user";
import { isIndexable } from "@/lib/indexing";
import { jsonLdHtml } from "@/lib/utils";
import {
  tenantDescription,
  tenantHeadline,
  tenantImage,
  tenantOpenGraph,
  tenantPersonLd,
  tenantUrl,
} from "@/lib/tenant-meta";

interface ProfileLayoutProps {
  children: React.ReactNode;
  params: Promise<{ username: string }>;
}

// ── Dynamic Metadata Per Profil ──────────────────────────────────────────────
export async function generateMetadata({ params }: ProfileLayoutProps): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfileByUsername(username);

  // Deliberately empty. A 404 must not advertise a title, and more to the
  // point: an unapproved portfolio and a username that was never registered
  // have to be indistinguishable, or approval status becomes enumerable from
  // the outside. Both arrive here as `null`.
  if (!profile) return {};

  const title = tenantHeadline(profile);
  const description = tenantDescription(profile);
  const profileUrl = tenantUrl(username);
  const image = tenantImage(profile);
  // Open signup, no review: a portfolio with no name of its own or nothing
  // published is not offered to search engines until it has both (ADR-020).
  const indexable = isIndexable(profile, await getPublishedItemCount(profile.id));

  // `images` is left out when the tenant has none of their own, so the
  // per-tenant generated card (opengraph-image.tsx) is used - never another
  // owner's image. Page titles are short; the template adds the name.
  return {
    title: {
      default: title,
      template: `%s - ${profile.name}`,
    },
    description,
    ...(indexable ? {} : { robots: { index: false, follow: false } }),
    keywords: [profile.name, profile.shortName, username, profile.role, profile.university, profile.location]
      .map((k) => k?.trim())
      .filter(Boolean) as string[],
    authors: [{ name: profile.name, url: profileUrl }],
    creator: profile.name,
    openGraph: tenantOpenGraph(profile, { url: profileUrl, title, description, type: "profile" }),
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#050505" },
  ],
};

// ── Profile Layout Component ─────────────────────────────────────────────────
export default async function ProfileLayout({
  children,
  params,
}: ProfileLayoutProps) {
  const { username } = await params;

  const profile = await getProfileByUsername(username);

  // getProfileByUsername already refuses anything not approved; this is the
  // second reading of the same fact, kept because the layout is the one place
  // guaranteed to run for every tenant route.
  if (!profile || profile.status !== "approved") {
    notFound();
  }

  const personLd = tenantPersonLd(profile);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(personLd) }}
      />
      <ProfileProvider value={profile}>
        <CommandPalette username={profile.username} contact={paletteContact(profile)} />
        {children}
        <TenantFooter profile={profile} />
      </ProfileProvider>
    </>
  );
}