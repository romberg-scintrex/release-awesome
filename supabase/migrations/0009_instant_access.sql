-- =============================================================================
-- 0009: instant access and consent
-- =============================================================================
-- ADR-020 (open registration, instant publication, no review) and ADR-022
-- (consent recorded and enforced in the database).
--
--   1. profiles.status      - 'approved' | 'suspended'; the default is live
--   2. consent columns      - consented_at, consent_version
--   3. handle_new_user()    - refuses a signup without consent; new profiles are
--                             live and carry the consent record
--   4. profiles_protect_columns() - also protects the two consent columns
--
-- Numbered 0009 because 0007 is security_lockdown and 0008 reserves `releases`.
-- Idempotent: safe to apply twice.
--
-- BEFORE APPLYING TO PRODUCTION
--   * This makes every profile still 'pending' LIVE immediately (section 1).
--     Review them first:
--       select username, created_at from public.profiles where status = 'pending';
--   * After this, any auth user created WITHOUT consent metadata is refused,
--     including one added from the Supabase dashboard. Create such users through
--     the Auth Admin API with user_metadata { consent: "true",
--     consent_version: "YYYY-MM-DD" }.
--   * Apply to a Supabase branch first and run supabase/tests/0009_*.test.sql.
-- =============================================================================


-- =============================================================================
-- Section 1: status semantics
-- =============================================================================
-- 'pending' meant "awaiting a person's review". There is no review any more, so
-- the state disappears: pending -> approved. 'rejected' becomes 'suspended' so
-- the word does not imply a review happened; it is now only an operator takedown
-- switch. The anonymous RLS policies from 0006 test `status = 'approved'` and are
-- unchanged - they now mean "not suspended".

alter table public.profiles drop constraint if exists profiles_status_check;

update public.profiles set status = 'approved'  where status = 'pending';
update public.profiles set status = 'suspended' where status = 'rejected';

alter table public.profiles alter column status set default 'approved';

alter table public.profiles
  add constraint profiles_status_check check (status in ('approved', 'suspended'));


-- =============================================================================
-- Section 2: consent columns
-- =============================================================================
-- Existing rows stay NULL on purpose: nobody who registered before this existed
-- has consented, and a backfill would fabricate agreement. The version is what
-- lets a later change to the text identify whose consent predates it.

alter table public.profiles
  add column if not exists consented_at     timestamptz,
  add column if not exists consent_version  text;


-- =============================================================================
-- Section 3: handle_new_user - consent required, profiles are live
-- =============================================================================
-- Identical to 0006 section 5 except the consent check at the top and the
-- inserted status and consent columns.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_requested text;      -- what the user explicitly asked for, if anything
  v_name      text;
  v_base      text;
  v_candidate text;
  v_suffix    int := 1;
  v_attempts  int := 0;
  v_explicit  boolean;
  v_cver      text;      -- the consent text version the user accepted
begin
  -- Consent is enforced HERE, not only in /api/register: the anon key is public,
  -- so anyone can call auth.signUp directly and skip the route (G38). A signup
  -- without an explicit `consent = true` and a well-formed version creates
  -- nothing - the exception rolls back the auth.users insert too.
  v_cver := coalesce(new.raw_user_meta_data->>'consent_version', '');
  if coalesce(new.raw_user_meta_data->>'consent', '') <> 'true'
     or v_cver !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'CONSENT_REQUIRED: accept the terms and privacy notice to register'
      using errcode = 'P0001';
  end if;

  v_requested := nullif(trim(new.raw_user_meta_data->>'username'), '');
  v_explicit  := v_requested is not null;

  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(new.email, '@', 1)
  );

  -- Sanitise: lowercase, collapse anything outside [a-z0-9-] into a hyphen,
  -- collapse hyphen runs, trim leading and trailing hyphens.
  v_base := lower(coalesce(v_requested, split_part(new.email, '@', 1), ''));
  v_base := regexp_replace(v_base, '[^a-z0-9-]+', '-', 'g');
  v_base := regexp_replace(v_base, '-{2,}', '-', 'g');
  v_base := trim(both '-' from v_base);

  -- Cap the stem at 32 so a numeric suffix cannot push the result past the
  -- 40-character ceiling, then re-trim in case truncation exposed a hyphen.
  if length(v_base) > 32 then
    v_base := trim(both '-' from substring(v_base from 1 for 32));
  end if;

  if v_explicit then
    -- Strict path: the user chose this, so tell them when it cannot be used.
    if v_base <> lower(v_requested) or length(v_base) < 3 then
      raise exception
        'USERNAME_INVALID: % must be 3-40 characters, lowercase letters, digits and inner hyphens only',
        v_requested
        using errcode = 'P0001';
    end if;
    if exists (select 1 from public.reserved_usernames r where r.name = v_base) then
      raise exception 'USERNAME_RESERVED: % is not available', v_requested
        using errcode = 'P0001';
    end if;
    if exists (select 1 from public.profiles p where lower(p.username) = v_base) then
      raise exception 'USERNAME_TAKEN: % is already taken', v_requested
        using errcode = 'P0001';
    end if;
    v_candidate := v_base;
  else
    -- Derived path: the user never saw this value, so allocate silently.
    if length(v_base) < 3 then
      v_base := 'user';
    end if;

    v_candidate := v_base;
    while exists (select 1 from public.reserved_usernames r where r.name = v_candidate)
       or exists (select 1 from public.profiles p where lower(p.username) = v_candidate)
    loop
      v_attempts := v_attempts + 1;
      -- Bail out to something certainly unique rather than spin forever.
      if v_attempts > 50 then
        v_candidate := v_base || '-' || replace(gen_random_uuid()::text, '-', '');
        v_candidate := substring(v_candidate from 1 for 40);
        exit;
      end if;
      v_candidate := v_base || '-' || v_suffix::text;
      v_suffix    := v_suffix + 1;
    end loop;
  end if;

  insert into public.profiles (id, username, name, email, status, consented_at, consent_version)
  values (new.id, v_candidate, v_name, new.email, 'approved', now(), v_cver)
  on conflict (id) do nothing;

  return new;
end;
$$;


-- =============================================================================
-- Section 4: profiles_protect_columns - the consent record is not tenant-editable
-- =============================================================================
-- A record the subject can edit is not a record. Re-consent runs server-side with
-- the service role, which this trigger lets through (it only guards the
-- `authenticated` and `anon` roles).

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
    if new.consented_at is distinct from old.consented_at then
      raise exception 'PROFILE_COLUMN_PROTECTED: consented_at' using errcode = '42501';
    end if;
    if new.consent_version is distinct from old.consent_version then
      raise exception 'PROFILE_COLUMN_PROTECTED: consent_version' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_columns on public.profiles;
create trigger profiles_protect_columns
  before update on public.profiles
  for each row execute function public.profiles_protect_columns();
