import Link from "next/link";
import { ArrowUpRight, Mail } from "lucide-react";
import { GithubIcon, LinkedinIcon, FacebookIcon, InstagramIcon } from "@/components/Elements/Icons";
import { safeEmail, safeHttpUrl } from "@/lib/safe-url";
import { PLATFORM } from "@/lib/utils";
import type { Profile } from "@/lib/types";

/**
 * A tenant's footer, built from that tenant's `Profile` and nothing else.
 *
 * It never reads `site_settings`, `SITE` or the platform footer config. A field
 * the tenant left empty renders nothing - it does not fall back to anyone else's
 * value - and links are validated (src/lib/safe-url.ts) because the tenant
 * typed them. Rendered by the tenant layout, which already holds the profile.
 */
export function TenantFooter({ profile }: Readonly<{ profile: Profile }>) {
  const year = new Date().getFullYear();
  const base = `/${profile.username}`;
  const name = profile.name || profile.username;
  const email = safeEmail(profile.email);

  const elsewhere = [
    { href: safeHttpUrl(profile.social?.github), label: "GitHub", Icon: GithubIcon, external: true },
    { href: safeHttpUrl(profile.social?.linkedin), label: "LinkedIn", Icon: LinkedinIcon, external: true },
    { href: safeHttpUrl(profile.social?.facebook), label: "Facebook", Icon: FacebookIcon, external: true },
    { href: safeHttpUrl(profile.social?.instagram), label: "Instagram", Icon: InstagramIcon, external: true },
    { href: email ? `mailto:${email}` : null, label: "Email", Icon: Mail, external: false },
  ].filter((i): i is typeof i & { href: string } => i.href !== null);

  return (
    <footer className="relative w-full border-t border-black/10 dark:border-white/10 mt-auto">
      <div className="container py-10 md:py-14">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.5fr_1fr_1fr] md:gap-12">
          <div className="col-span-2 md:col-span-1">
            <Link href={base} className="inline-flex items-center font-display text-2xl font-bold tracking-tighter">
              <span className="text-ink-900 dark:text-white">{name}</span>
            </Link>
            {profile.description && <p className="mt-4 max-w-md text-sm text-ink-400">{profile.description}</p>}
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">Navigate</h4>
            <ul className="mt-4 space-y-2 text-sm">
              {[
                { href: base, label: "Home" },
                { href: `${base}/about`, label: "About" },
                { href: `${base}/blog`, label: "Blog" },
                { href: `${base}/contact`, label: "Contact" },
              ].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="inline-flex items-center gap-1.5 text-ink-700 transition-colors hover:text-ink-950 dark:text-ink-200 dark:hover:text-white"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {elsewhere.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">Elsewhere</h4>
              <ul className="mt-4 space-y-2 text-sm">
                {elsewhere.map(({ href, label, Icon, external }) => (
                  <li key={label}>
                    <a
                      href={href}
                      target={external ? "_blank" : undefined}
                      rel={external ? "noreferrer noopener" : undefined}
                      className="group inline-flex items-center gap-2 text-ink-700 transition-colors hover:text-ink-950 dark:text-ink-200 dark:hover:text-white"
                    >
                      <Icon size={14} />
                      {label}
                      <ArrowUpRight
                        size={12}
                        className="-translate-x-1 translate-y-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-10 flex flex-col items-center gap-2 border-t border-black/10 pt-6 text-center dark:border-white/10 sm:flex-row sm:justify-between sm:text-left md:mt-12">
          <p className="text-xs text-ink-400">
            © {year} {name}
          </p>
          <p className="text-xs text-ink-400">
            Portfolio on{" "}
            <Link href="/" className="text-ink-700 underline-offset-4 hover:underline dark:text-ink-200">
              {PLATFORM.name}
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
