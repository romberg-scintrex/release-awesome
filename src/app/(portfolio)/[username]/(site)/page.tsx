import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HeroSection } from "@/components/Layouts/HeroSection";
import { MarqueeTech } from "@/components/Layouts/MarqueeTech";
import { WritingSliderSection } from "@/components/Layouts/WritingSliderSection";
import { Testimonials } from "@/components/Layouts/Testimonials";
import { jsonLdHtml } from "@/lib/utils";
import {
  tenantDescription,
  tenantHeadline,
  tenantOpenGraph,
  tenantUrl,
} from "@/lib/tenant-meta";
import { blogsToSlides, hasWebGlHero } from "@/lib/hero";
import { safeHttpUrl } from "@/lib/safe-url";
import { 
  getProfileByUsername, 
  getToolsByUsername, 
  getTestimonialsByUsername,
  getBlogsByUsername,
} from "@/lib/queries-by-user";

export const revalidate = 60;
export const dynamic = "force-static";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfileByUsername(username);

  if (!profile) return {};

  const canonicalUrl = tenantUrl(username);
  const title = tenantHeadline(profile);
  const description = tenantDescription(profile);

  return {
    // `absolute`: the layout's "%s - Name" template would repeat the name.
    title: { absolute: title },
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: tenantOpenGraph(profile, { url: canonicalUrl, title, description, type: "profile" }),
  };
}

export default async function TenantHomePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;

  // Fetch data spesifik tenant secara paralel
  const [profile, tools, testimonials, blogs] = await Promise.all([
    getProfileByUsername(username),
    getToolsByUsername(username),
    getTestimonialsByUsername(username),
    getBlogsByUsername(username),
  ]);

  if (!profile) notFound();

  const slides = blogsToSlides(username, blogs ?? []);

  const profilePageLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${tenantUrl(username)}/#profilepage`,
    url: tenantUrl(username),
    mainEntity: { "@id": `${tenantUrl(username)}/#person` },
  };

  return (
    <>
      {/* Preload the tenant's own hero layers - only when both exist, and never a
          default: the old /images/p2,p3 fallbacks were the platform owner's photos. */}
      {hasWebGlHero(profile) && (
        <>
          <link
            rel="preload"
            as="image"
            href={safeHttpUrl(profile.heroBackURL) ?? undefined}
            media="(min-width: 768px)"
            crossOrigin="anonymous"
            fetchPriority="high"
          />
          <link
            rel="preload"
            as="image"
            href={safeHttpUrl(profile.heroFrontURL) ?? undefined}
            media="(min-width: 768px)"
            crossOrigin="anonymous"
            fetchPriority="high"
          />
        </>
      )}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(profilePageLd) }}
      />

      {/* Komponen Utama dengan data tenant */}
      <HeroSection profile={profile} />
      
      <MarqueeTech tools={tools ?? []} />

      {/* The tenant's own published posts; the section is omitted without any. */}
      {slides.length > 0 && (
        <WritingSliderSection
          slides={slides}
          heading={{
            index: "01",
            eyebrow: "Writing",
            title: "Latest writing",
            description: `Recent posts from ${profile.name || profile.username}.`,
          }}
        />
      )}

      <Testimonials 
        testimonials={testimonials ?? []}
        heading={{
          index: "02",
          eyebrow: "Kind words",
          title: "What people I've worked with say",
          description: "Notes from collaborators, mentors, and clients.",
        }}
      />
    </>
  );
}