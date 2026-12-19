-- =============================================================================
-- Migration 0007: Security Lockdown
-- =============================================================================
-- Closes two holes that open registration turned from theoretical into live.
-- Both come from policies written when "authenticated" meant "the one admin";
-- since anyone can now register, it means "anyone".
--
--   1. G56  site_settings and posts are writable by every signed-in user
--   2. G37  a tenant can rewrite their own profiles.status / username / id
--
-- Self-contained and idempotent: safe to apply twice, no dependency on any later
-- migration. Deliberately does NOT change the meaning of profiles.status or add
-- consent - that is 0008 (feature/release-awesome/0014).
--
-- Spec:  .claude/specs/instant-tenant-portfolio/ (tasks 1.3, plus G56)
-- Notes: .claude/steering/current-state.md -> G37, G56
--
-- BEFORE APPLYING TO PRODUCTION, read what is actually there, because a policy
-- created in the dashboard would not appear in the repo:
--
--   select tablename, policyname, cmd, roles, qual, with_check
--     from pg_policies
--    where schemaname = 'public' and tablename in ('site_settings', 'posts', 'profiles')
--    order by tablename, policyname;
-- =============================================================================


-- =============================================================================
-- Section 1: site_settings and posts become read-only to clients
-- =============================================================================
-- 0001 created settings_insert / settings_update, and 0002 created posts_insert /
-- posts_update / posts_delete, each `to authenticated with check (true)`. 0005
-- rebuilt the policies for projects, testimonials, about_scenes, blogs, tools and
-- storage.objects - and never touched these two tables.
--
-- Nothing in the application writes either table through a client any more:
-- updateSettings() writes profiles, and the blog admin writes blogs. Both tables
-- are superseded legacy (G16). So the right posture is no client writes at all,
-- not a per-tenant rewrite of policies for tables that are going away.
--
-- Two layers, so a future policy added by mistake cannot silently re-open this:
--   a) drop every non-SELECT policy, whatever it is called
--   b) revoke the table privilege itself from the client roles
-- The service role and the postgres role (dashboard, SQL editor, migrations)
-- bypass RLS and keep their privileges, so seed scripts and the operator are
-- unaffected.

do $$
declare
  pol record;
begin
  for pol in
    select schemaname, tablename, policyname
      from pg_policies
     where schemaname = 'public'
       and tablename in ('site_settings', 'posts')
       and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  loop
    execute format('drop policy %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  end loop;
end
$$;

revoke insert, update, delete, truncate on public.site_settings from anon, authenticated;
revoke insert, update, delete, truncate on public.posts         from anon, authenticated;

-- posts_select (0002) was `published = true or auth.role() = 'authenticated'`, so
-- any signed-in tenant could also READ the owner's unpublished drafts. Published
-- only, now. site_settings_select stays `using (true)`: the owner's public
-- profile is meant to be public.
drop policy if exists "posts_select" on public.posts;
create policy "posts_select" on public.posts
  for select using (published = true);


-- =============================================================================
-- Section 2: profiles - identity and takedown state are not tenant-editable
-- =============================================================================
-- 0005's profiles_auth_update is `using (auth.uid() = id) with check (auth.uid() = id)`
-- with no column restriction, and every browser holds the anon key plus its own
-- JWT. So `PATCH /rest/v1/profiles?id=eq.<me>` with {"status": "approved"} self-
-- approves, and {"username": "admin"} renames a tenant to a reserved word -
-- handle_new_user() only runs on INSERT, so the reserved list is never consulted.
--
-- A trigger rather than column grants (`revoke update ... grant update (cols)`):
-- with grants, every column added later needs its own grant or the settings form
-- silently stops saving it - the failure mode G21 already taught this repo. The
-- trigger protects the columns that matter and lets new columns default to
-- editable.
--
-- Keyed on the invoking ROLE, not on auth.uid(): PostgREST runs a client request
-- as `authenticated` (or `anon`); the dashboard, the SQL editor, migrations and
-- the service role run as postgres / service_role, and are exactly who SHOULD be
-- able to change these columns. current_user is that role for a SECURITY INVOKER
-- function, and does not depend on how a JWT claim happens to be exposed.

create or replace function public.profiles_protect_columns()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from old.id then
      raise exception 'PROFILE_COLUMN_PROTECTED: id' using errcode = '42501';
    end if;
    if new.username is distinct from old.username then
      raise exception 'PROFILE_COLUMN_PROTECTED: username' using errcode = '42501';
    end if;
    if new.status is distinct from old.status then
      raise exception 'PROFILE_COLUMN_PROTECTED: status' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_columns on public.profiles;
create trigger profiles_protect_columns
  before update on public.profiles
  for each row execute function public.profiles_protect_columns();
