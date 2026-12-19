-- Re-consent stamping (ADR-022). Run AFTER 0001..0009 on a Supabase BRANCH or
-- throwaway project - never on production.
--
--   psql "$BRANCH_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/0019_reconsent.test.sql
--
-- The server action writes consent through the SERVICE ROLE; a tenant must not be
-- able to do the same through the public API. This checks both halves.

do $$
declare
  u uuid := gen_random_uuid();
  raised boolean := false;
  v text;
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values (u, 'recons@test.invalid',
          '{"consent":"true","consent_version":"2020-01-01","username":"reconsent-a"}'::jsonb);
  -- An account that predates consent recording.
  update public.profiles set consented_at = null, consent_version = null where id = u;

  -- A tenant (authenticated) cannot stamp their own consent.
  perform set_config('request.jwt.claim.sub', u::text, true);
  set local role authenticated;
  begin
    update public.profiles set consent_version = '2026-12-20', consented_at = now() where id = u;
  exception when others then
    if sqlerrm like 'PROFILE_COLUMN_PROTECTED%' then raised := true; else raise; end if;
  end;
  reset role;
  if not raised then raise exception 'FAIL: a tenant could stamp their own consent'; end if;

  -- The server (not authenticated/anon) can.
  update public.profiles set consent_version = '2026-12-20', consented_at = now() where id = u;
  select consent_version into v from public.profiles where id = u;
  if v is distinct from '2026-12-20' then raise exception 'FAIL: server stamp did not apply'; end if;

  delete from auth.users where id = u;
  raise notice 'OK: 0019 re-consent stamping';
end $$;
