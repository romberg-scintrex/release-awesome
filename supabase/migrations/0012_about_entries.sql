-- =============================================================================
-- 0012: about_entries - "Section 2" of the About page (experience and education)
-- =============================================================================
-- About section 1 is the scroll story (`about_scenes`, at most three scenes).
-- Section 2 is a plain list of what the owner has done and studied. It is
-- per-tenant like every content table: `user_id` cascades from `profiles`, so a
-- deleted account (ADR-023) takes its entries with it.
--
-- Additive: creates one table. Idempotent: safe to apply twice. Nothing is
-- read or rewritten from existing tables.
--
-- A tenant's section 2 is shown on their About page only when it has at least
-- one PUBLISHED entry - there is no separate on/off switch to forget.
--
-- BEFORE APPLYING TO PRODUCTION: apply on a Supabase branch first and run
-- supabase/tests/0012_about_entries.test.sql there.
-- =============================================================================

create table if not exists public.about_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  kind          text not null check (kind in ('experience', 'education')),
  -- Role for experience, degree or programme for education.
  title         text not null check (char_length(title) between 1 and 120),
  organization  text not null default '' check (char_length(organization) <= 120),
  location      text not null default '' check (char_length(location) <= 80),
  start_year    smallint not null check (start_year between 1950 and 2100),
  -- NULL means "no end year": either still ongoing (is_current) or not given.
  end_year      smallint check (end_year between 1950 and 2100),
  is_current    boolean not null default false,
  description   text not null default '' check (char_length(description) <= 600),
  published     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint about_entries_period_chk  check (end_year is null or end_year >= start_year),
  constraint about_entries_current_chk check (not is_current or end_year is null)
);

create index if not exists about_entries_user_kind_idx
  on public.about_entries (user_id, kind, published);

drop trigger if exists trg_about_entries_updated on public.about_entries;
create trigger trg_about_entries_updated before update on public.about_entries
  for each row execute function public.set_updated_at();

-- At most 10 entries per kind per tenant. The admin enforces it too, but a
-- tenant can talk to PostgREST directly, and RLS alone would let them insert
-- without limit.
create or replace function public.about_entries_limit()
returns trigger
language plpgsql
as $$
begin
  if (select count(*) from public.about_entries
        where user_id = new.user_id and kind = new.kind) >= 10 then
    raise exception 'about_entries: at most 10 % entries per account', new.kind
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_about_entries_limit on public.about_entries;
create trigger trg_about_entries_limit before insert on public.about_entries
  for each row execute function public.about_entries_limit();

alter table public.about_entries enable row level security;

drop policy if exists "about_entries_select" on public.about_entries;
drop policy if exists "about_entries_insert" on public.about_entries;
drop policy if exists "about_entries_update" on public.about_entries;
drop policy if exists "about_entries_delete" on public.about_entries;

-- Anyone reads PUBLISHED rows; an owner also reads their own drafts.
create policy "about_entries_select" on public.about_entries
  for select using (published = true or user_id = (select auth.uid()));
create policy "about_entries_insert" on public.about_entries
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "about_entries_update" on public.about_entries
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "about_entries_delete" on public.about_entries
  for delete to authenticated using (user_id = (select auth.uid()));

-- Visitors only ever read.
revoke insert, update, delete, truncate on public.about_entries from anon;
