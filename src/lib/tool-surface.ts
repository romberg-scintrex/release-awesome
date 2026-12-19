import type { ToolSurface } from "@/lib/types";

/**
 * Resolves which surface a `tools` row belongs to.
 *
 * Migration 0010 adds `tools.surface`. Until it is applied the column is
 * absent, and reading `undefined` as "tool" would put every legacy tech-stack
 * row back on the tools catalogue - the very bug this fixes (G22). So an
 * absent value is inferred the way the migration backfills it: an external row
 * with no component is a tech-stack entry.
 */
export function resolveSurface(row: {
  surface?: string | null;
  kind?: string | null;
  component_key?: string | null;
}): ToolSurface {
  if (row.surface === "stack" || row.surface === "tool") return row.surface;
  return row.kind === "external" && !row.component_key ? "stack" : "tool";
}
