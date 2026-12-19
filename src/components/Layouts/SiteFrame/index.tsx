"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { Navbar } from "../Navbar";
import { Footer } from "../Footer";
import { PlatformShell } from "../PlatformShell";
import { footerKind, isBareRoute, routeKind } from "@/lib/routes";
import { CustomCursor } from "@/components/Elements/CustomCursor";
import { PageTransition } from "@/components/Elements/PageTransition";
import { CommandPalette } from "@/components/Elements/CommandPalette";
import { RouteProgress } from "@/components/Elements/RouteProgress";
import { ScrollTop } from "@/components/Elements/ScrollTop";
import { ScrollSmooth } from "@/components/Elements/ScrollSmooth";
import { useProfile } from "@/components/Elements/Providers/ProfileProvider";
import type { Profile, SiteSettings } from "@/lib/types";

interface SiteFrameProps {
  settings: SiteSettings;
  profile?: Profile;
  children: ReactNode;
}

/**
 * Renders the public marketing chrome (nav, footer, cursor, command palette,
 * page transitions). Consumes profile either via props or ProfileContext.
 */
export function SiteFrame({
  settings,
  profile: propProfile,
  children,
}: Readonly<SiteFrameProps>) {
  const pathname = usePathname();
  const contextProfile = useProfile();
  
  // Memprioritaskan prop profile jika dipass langsung, jika tidak gunakan dari context
  const profile = propProfile ?? contextProfile;

  // One classifier decides both questions (src/lib/routes.ts): which paths are
  // bare, and which footer a path gets. Do not add a path list here.
  const path = pathname ?? "/";
  const footer = footerKind(path);

  // Every platform route is one screen: chrome + scrolling main + pinned
  // footer (PlatformShell). Only the home page also gets the portfolio navbar,
  // cursor and command palette; the other platform pages are self-contained.
  if (routeKind(path) === "platform") {
    if (isBareRoute(path)) {
      return <PlatformShell>{children}</PlatformShell>;
    }
    return (
      <MotionConfig reducedMotion="user">
        <RouteProgress />
        <CustomCursor />
        <CommandPalette />
        <PlatformShell top={<Navbar profile={profile} />}>
          <PageTransition>{children}</PageTransition>
        </PlatformShell>
      </MotionConfig>
    );
  }

  // The CMS renders bare and without a footer.
  if (isBareRoute(path)) return <>{children}</>;

  return (
    <MotionConfig reducedMotion="user">
      <ScrollSmooth />
      <RouteProgress />
      <CustomCursor />
      <Navbar profile={profile} />
      {/* A tenant's palette is rendered by the tenant layout, which holds the
          profile; here it would have none, and must not borrow the owner's. */}
      {routeKind(path) !== "tenant" && <CommandPalette />}
      <PageTransition>
        <main className="relative">{children}</main>
      </PageTransition>
      {/* "tenant" is rendered by the tenant layout, which holds the profile. */}
      {footer === "legacy-owner" && <Footer settings={settings} profile={profile} />}
      <ScrollTop />
    </MotionConfig>
  );
}