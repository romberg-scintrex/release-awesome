"use client";

import dynamic from "next/dynamic";
import { NoiseTexture } from "@/components/Elements/NoiseTexture";
import { HeroOverlay } from "@/components/Fragments/HeroOverlay";
import { MobileHero } from "@/components/Fragments/HeroMobile";
import { GradientMesh } from "@/components/Elements/GradientMesh";
import { hasWebGlHero } from "@/lib/hero";
import type { Profile } from "@/lib/types";

const MaskRevealHero = dynamic(
  () => import("@/components/Fragments/MaskReveal"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[100svh] min-h-[640px] w-full bg-[rgb(var(--bg))]" />
    ),
  }
);

interface HeroSectionProps {
  /** Required: a hero is always some tenant's hero; there is no default one. */
  profile: Profile;
}

export function HeroSection({ profile }: HeroSectionProps) {
  return (
    <section className="relative isolate">
      {/* Mobile — bespoke editorial hero (no WebGL, touch-first) */}
      <MobileHero profile={profile} className="md:hidden" />

      {/* Tablet / desktop — WebGL fluid mask-reveal hero */}
      <div className="relative hidden h-[100svh] min-h-[640px] w-full overflow-hidden md:block">
        {hasWebGlHero(profile) ? (
          <MaskRevealHero profile={profile} />
        ) : (
          // No images uploaded yet: a plain stage under the name, not the owner's photos.
          <GradientMesh className="opacity-40" />
        )}
        <HeroOverlay profile={profile} />
        <NoiseTexture className="z-30" opacity={0.04} />
        {/* Bottom fade into next section — sits BEHIND the overlay rail (z-15 < overlay z-20) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-40 bg-gradient-to-b from-transparent via-[rgb(var(--bg)/0.5)] to-[rgb(var(--bg))]" />
      </div>
    </section>
  );
}