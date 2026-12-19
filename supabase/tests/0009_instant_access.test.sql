-- Tests for 0009_instant_access.sql. Run AFTER 0001..0009 on a Supabase BRANCH or
-- throwaway project - never on production (this inserts auth.users rows).
--
--   psql "$BRANCH_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/0009_instant_access.test.sql
--
-- Every check raises on failure; the file ends with a NOTICE on success.

-- ---------------------------------------------------------------------------
-- P8: a signup without consent creates NOTHING (no auth.users, no profiles row)
-- ---------------------------------------------------------------------------
do $$
declare
  case_meta jsonb;
  raised boolean;
  n int;
begin
  foreach case_meta in array array[
    '{"username":"nocons-a"}'::jsonb,
    '{"username":"nocons-b","consent":"false","consent_version":"2026-12-20"}'::jsonb,
    '{"username":"nocons-c","consent":"true"}'::jsonb,
    '{"username":"nocons-d","consent":"true","consent_version":"latest"}'::jsonb,
    '{"username":"nocons-e","consent":true,"consent_version":""}'::jsonb
  ] loop
    raised := false;
    begin
      insert into auth.users (id, email, raw_user_meta_data)
      values (gen_random_uuid(), 'x-' || gen_random_uuid()::text || '@test.invalid', case_meta);
    exception when others then
      if sqlerrm like 'CONSENT_REQUIRED%' then raised := true; else raise; end if;
    end;
    if not raised then raise exception 'FAIL P8: signup accepted without valid consent: %', case_meta; end if;
  end loop;

  select count(*) into n from public.profiles where username like 'nocons-%';
  if n <> 0 then raise exception 'FAIL P8: % profile(s) created by refused signups', n; end if;
  select count(*) into n from auth.users where raw_user_meta_data->>'username' like 'nocons-%';
  if n <> 0 then raise exception 'FAIL P8: % auth user(s) left behind', n; end if;
end $$;

-- ---------------------------------------------------------------------------
-- A signup WITH consent is live at once and carries the consent record
-- ---------------------------------------------------------------------------
do $$
declare
  uid uuid := 'cccccccc-0000-0000-0000-000000000003';
  p public.profiles%rowtype;
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values (uid, 'c@test.invalid',
          '{"username":"tenant-c","consent":"true","consent_version":"2026-12-20"}'::jsonb);

  select * into p from public.profiles where id = uid;
  if not found then raise exception 'FAIL: consented signup created no profile'; end if;
  if p.status <> 'approved' then raise exception 'FAIL ADR-020: new profile is %, expected approved', p.status; end if;
  if p.consented_at is null then raise exception 'FAIL ADR-022: consented_at not stamped'; end if;
  if p.consent_version <> '2026-12-20' then raise exception 'FAIL ADR-022: consent_version is %', p.consent_version; end if;
  if p.consented_at < now() - interval '1 minute' then raise exception 'FAIL: consented_at is not the server clock'; end if;
end $$;

-- Derived usernames still work (the existing 0006 behaviour is preserved)
do $$
declare p public.profiles%rowtype;
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values ('dddddddd-0000-0000-0000-000000000004', 'derived.name@test.invalid',
          '{"consent":"true","consent_version":"2026-12-20"}'::jsonb);
  select * into p from public.profiles where id = 'dddddddd-0000-0000-0000-000000000004';
  if p.username is distinct from 'derived-name' then raise exception 'FAIL: derived username is %', p.username; end if;
end $$;

-- ---------------------------------------------------------------------------
-- status: 'pending' / 'rejected' no longer exist; the default is live
-- ---------------------------------------------------------------------------
do $$
declare raised boolean := false;
begin
  begin
    update public.profiles set status = 'pending' where id = 'cccccccc-0000-0000-0000-000000000003';
  exception when check_violation then raised := true; end;
  if not raised then raise exception 'FAIL: status = pending is still allowed'; end if;

  raised := false;
  begin
    update public.profiles set status = 'rejected' where id = 'cccccccc-0000-0000-0000-000000000003';
  exception when check_violation then raised := true; end;
  if not raised then raise exception 'FAIL: status = rejected is still allowed'; end if;

  -- the operator's takedown switch still works (runs as the table owner)
  update public.profiles set status = 'suspended' where id = 'cccccccc-0000-0000-0000-000000000003';
  update public.profiles set status = 'approved'  where id = 'cccccccc-0000-0000-0000-000000000003';
end $$;

-- ---------------------------------------------------------------------------
-- D8: a tenant cannot edit the consent record; ordinary edits still work
-- ---------------------------------------------------------------------------
do $$
declare
  raised boolean;
  col text;
begin
  perform set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000003', true);
  set local role authenticated;

  foreach col in array array['consented_at', 'consent_version'] loop
    raised := false;
    begin
      if col = 'consented_at' then
        update public.profiles set consented_at = now() + interval '1 day'
         where id = 'cccccccc-0000-0000-0000-000000000003';
      else
        update public.profiles set consent_version = '2099-01-01'
         where id = 'cccccccc-0000-0000-0000-000000000003';
      end if;
    exception when insufficient_privilege then
      raised := sqlerrm like 'PROFILE_COLUMN_PROTECTED: ' || col;
    end;
    if not raised then raise exception 'FAIL D8: tenant changed % without the protected-column error', col; end if;
  end loop;

  -- an unrelated edit, and a no-op write of the protected columns, both succeed
  update public.profiles set name = 'Renamed' where id = 'cccccccc-0000-0000-0000-000000000003';
  update public.profiles
     set consented_at = consented_at, consent_version = consent_version
   where id = 'cccccccc-0000-0000-0000-000000000003';

  reset role;
end $$;

-- The 0007 protections are intact after the trigger was redefined
do $$
declare raised boolean := false;
begin
  perform set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000003', true);
  set local role authenticated;
  begin
    update public.profiles set status = 'suspended' where id = 'cccccccc-0000-0000-0000-000000000003';
  exception when insufficient_privilege then raised := true; end;
  reset role;
  if not raised then raise exception 'FAIL G37: tenant changed own status after 0009'; end if;
end $$;

do $$ begin raise notice '0009_instant_access: all checks passed'; end $$;
