import { heroCv, heroSocials } from "@/lib/hero";
import { safeEmail } from "@/lib/safe-url";
import type { Profile } from "@/lib/types";

/** Validated contact details a tenant's command palette may offer. */
export interface PaletteContact {
  cvURL: string | null;
  email: string | null;
  social: { key: "github" | "linkedin" | "facebook" | "instagram"; label: string; href: string }[];
}

/** From the tenant's own `Profile` only; anything unset or unsafe is absent. */
export function paletteContact(profile: Profile): PaletteContact {
  return {
    cvURL: heroCv(profile),
    email: safeEmail(profile.email),
    social: heroSocials(profile),
  };
}
