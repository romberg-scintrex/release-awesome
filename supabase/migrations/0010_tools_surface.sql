-- =============================================================================
-- 0010: tools.surface - "tools" stopped meaning two things (G22)
-- =============================================================================
-- `tools` carried two concepts: the tech-stack marquee on a tenant's home page
-- and the browser-tools catalogue at /:username/tools. Every existing row is a
-- tech-stack entry (gcp, golang, react ...), so the catalogue offered "Google
-- Cloud Platform" as a tool you could use.
--
--   surface = 'tool'  -> listed at /:username/tools
--   surface = 'stack' -> the marquee on /:username only
--
-- The backfill runs ONCE, only when this migration adds the column: rows that
-- exist at that moment and have no component are tech-stack entries. A re-run
-- must not reclassify a tenant's real external tool, so it is guarded.
-- CAVEAT: a genuine link-out tool that already exists (external, no component) is
-- indistinguishable from a tech-stack entry, so it moves to 'stack'. Check with
--   select slug, name from public.tools where kind = 'external';
-- and re-mark it with "Shown as: A tool" in the admin afterwards.
-- Idempotent: safe to apply twice. Additive: nothing is dropped or rewritten
-- except the one-time `surface` backfill.
-- =============================================================================

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tools' and column_name = 'surface'
  ) then
    alter table public.tools
      add column surface text not null default 'tool'
      check (surface in ('tool', 'stack'));

    update public.tools
       set surface = 'stack'
     where kind = 'external' and component_key is null;
  end if;
end $$;

create index if not exists tools_user_surface_idx
  on public.tools (user_id, surface, published, sort_order);
