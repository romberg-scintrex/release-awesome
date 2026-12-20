"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderGit2,
  Newspaper,
  MessageSquareQuote,
  Settings,
  ShieldCheck,
  UserRound,
  Wrench,
  ChevronDown,
  LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { adminPath } from "@/lib/admin/paths";

interface NavChild {
  href: string;
  label: string;
  exact?: boolean;
  /** A path prefix that belongs to a sibling and must not light this child up. */
  exclude?: string;
}

interface NavItem {
  href?: string;
  label: string;
  Icon: LucideIcon;
  exact?: boolean;
  /** `data-tour` id the guided tour points at. */
  tour?: string;
  /** A group: About has two sections. The group itself is not a link. */
  children?: NavChild[];
}

/**
 * Every tenant sees the same items; RLS scopes what they can touch.
 *
 * Casbin used to filter this list, and because an unmatched subject fell back
 * to ["dashboard"] it also hid the entries that pointed nowhere. With it gone,
 * a link that 404s is just a trap - so **this list contains only routes that
 * exist**, and adding one is part of building its page.
 *
 * About is a group of two pages: section 1 (the story, at /about) and
 * section 2 (experience and education, at /about/section-2).
 *
 * src/components/Layouts/AdminNavbar/index.test.ts asserts every href here
 * resolves to a real page, so re-adding one early fails CI.
 */
/**
 * The items as sub-paths under `/:username/admin`. `href` is built per user by
 * `adminNavItems`; keeping the sub-path here is what the route test checks.
 */
export const ADMIN_NAV_SUBPATHS = [
  { sub: "", label: "Dashboard", Icon: LayoutDashboard, exact: true },
  { sub: "/projects", label: "Projects", Icon: FolderGit2, exact: false },
  { sub: "/blog", label: "Blog", Icon: Newspaper, exact: false },
  { sub: "/tools", label: "Tools", Icon: Wrench, exact: false },
  {
    sub: "/about",
    label: "About",
    Icon: UserRound,
    exact: false,
    children: [
      { sub: "/about", label: "Section 1 · Your story", exact: false, exclude: "/about/section-2" },
      { sub: "/about/section-2", label: "Section 2 · Experience & education", exact: false },
    ],
  },
  { sub: "/testimonials", label: "Testimonials", Icon: MessageSquareQuote, exact: false },
  { sub: "/settings", label: "Settings", Icon: Settings, exact: false },
  { sub: "/account", label: "Account", Icon: ShieldCheck, exact: false },
] as const;

export function adminNavItems(username: string): NavItem[] {
  return ADMIN_NAV_SUBPATHS.map((item) => {
    const { sub, label, Icon, exact } = item;
    const children =
      "children" in item
        ? item.children.map((c) => ({
            href: adminPath(username, c.sub),
            label: c.label,
            exact: c.exact,
            exclude: "exclude" in c ? adminPath(username, c.exclude) : undefined,
          }))
        : undefined;
    return {
      href: adminPath(username, sub),
      label,
      Icon,
      exact,
      children,
      tour: `nav-${sub.slice(1) || "dashboard"}`,
    };
  });
}

function childActive(child: NavChild, pathname: string): boolean {
  if (child.exclude && (pathname === child.exclude || pathname.startsWith(`${child.exclude}/`))) return false;
  return child.exact ? pathname === child.href : pathname.startsWith(child.href);
}

export function NavbarAdmin({ username }: Readonly<{ username: string }>) {
  const pathname = usePathname();
  const items = adminNavItems(username);

  return (
    <nav className="mt-6 space-y-1">
      {items.map((item) => {
        if (item.children) {
          return <NavGroup key={item.label} item={item} pathname={pathname} />;
        }

        const active = item.exact
          ? pathname === item.href
          : pathname.startsWith(item.href!);

        return (
          <Link
            key={item.href}
            href={item.href!}
            data-tour={item.tour}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-black/[0.06] text-ink-950 dark:bg-white/10 dark:text-white"
                : "text-ink-500 hover:bg-black/[0.04] hover:text-ink-950 dark:text-ink-300 dark:hover:bg-white/5 dark:hover:text-white",
            )}
          >
            <item.Icon size={16} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function NavGroup({ item, pathname }: { item: NavItem; pathname: string }) {
  const isChildActive = item.children?.some((child) => childActive(child, pathname)) ?? false;

  const [isOpen, setIsOpen] = useState(isChildActive);
  const Icon = item.Icon;

  return (
    <div className="space-y-1">
      <button
        type="button"
        data-tour={item.tour}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
          isChildActive
            ? "text-ink-950 dark:text-white"
            : "text-ink-500 hover:bg-black/[0.04] hover:text-ink-950 dark:text-ink-300 dark:hover:bg-white/5 dark:hover:text-white"
        )}
      >
        <div className="flex items-center gap-2.5">
          <Icon size={16} />
          {item.label}
        </div>
        <ChevronDown
          size={14}
          className={cn("transition-transform duration-200", isOpen && "rotate-180")}
        />
      </button>

      {isOpen && (
        <div className="relative ml-4 space-y-1 pl-3.5 before:absolute before:left-1.5 before:top-1 before:bottom-1 before:w-[1px] before:bg-black/10 dark:before:bg-white/10">
          {item.children?.map((child) => {
            const active = childActive(child, pathname);

            return (
              <Link
                key={child.href}
                href={child.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-black/[0.06] text-ink-950 dark:bg-white/10 dark:text-white font-semibold"
                    : "text-ink-500 hover:bg-black/[0.04] hover:text-ink-950 dark:text-ink-300 dark:hover:bg-white/5 dark:hover:text-white"
                )}
              >
                {child.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}