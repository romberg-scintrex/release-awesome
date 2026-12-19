import type { CSSProperties } from "react";

/**
 * The rolling role line in the hero. The roles are the tenant's own (derived from
 * `profile.role`, see lib/hero.ts); with none it renders nothing, and with one it
 * is static text - there is nothing to roll between.
 */
export function RoleTicker({ roles }: Readonly<{ roles: string[] }>) {
  if (roles.length === 0) return null;

  const cls = "block h-6 whitespace-nowrap text-sm font-semibold leading-6 text-gradient sm:text-base";

  if (roles.length === 1) {
    return <span className={cls}>{roles[0]}</span>;
  }

  return (
    <span className="relative inline-flex h-6 overflow-hidden align-baseline" aria-label={roles.join(", ")}>
      <span
        aria-hidden
        className="role-roll flex flex-col"
        style={
          {
            "--role-rh": "24px",
            "--role-dur": `${roles.length * 2.5}s`,
          } as CSSProperties
        }
      >
        {roles.map((role, idx) => (
          <span key={`${role}-${idx}`} className={cls}>
            {role}
          </span>
        ))}
        {/* A copy of the first at the end, so the loop wraps seamlessly. */}
        <span className={cls}>{roles[0]}</span>
      </span>
    </span>
  );
}
