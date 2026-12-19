-- Tests for 0007_security_lockdown.sql. Run AFTER 0001..0007 on a Supabase BRANCH
-- or throwaway project - never on production (this inserts and updates rows).
--
--   psql "$BRANCH_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/0007_security_lockdown.test.sql
--
-- Every check raises on failure and the file ends with a NOTICE on success.
-- Each block runs as the role PostgREST would use and rolls back its own changes.

-- Fixtures (as the table owner). Two tenants, A and B, each with a profile.
begin;
  -- The consent metadata is required from 0009 on (handle_new_user refuses a
  -- signup without it) and is harmless before that, so this file runs on either.
  insert into auth.users (id, email, raw_user_meta_data) values
    ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.invalid',
     '{"consent":"true","consent_version":"2026-12-20"}'),
    ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.invalid',
     '{"consent":"true","consent_version":"2026-12-20"}')
  on conflict (id) do nothing;
  -- handle_new_user() normally creates these; make sure they exist either way.
  insert into public.profiles (id, username, name, email) values
    ('aaaaaaaa-0000-0000-0000-000000000001', 'tenant-a', 'A', 'a@test.invalid'),
    ('bbbbbbbb-0000-0000-0000-000000000002', 'tenant-b', 'B', 'b@test.invalid')
  on conflict (id) do nothing;
  insert into public.site_settings (id, name) values (1, 'Owner')
    on conflict (id) do update set name = 'Owner';
  insert into public.posts (slug, title, published) values
    ('t-pub', 'Published', true), ('t-draft', 'Draft', false)
  on conflict (slug) do nothing;
commit;

-- ---------------------------------------------------------------------------
-- G56: a signed-in tenant cannot write site_settings or posts
-- ---------------------------------------------------------------------------
do $$
declare
  n int;
  denied boolean;
begin
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
  set local role authenticated;

  -- UPDATE: RLS has no policy, so it affects zero rows (or the privilege revoke raises).
  begin
    update public.site_settings set name = 'DEFACED' where id = 1;
    get diagnostics n = row_count;
    denied := (n = 0);
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then raise exception 'FAIL G56: tenant updated site_settings'; end if;

  begin
    insert into public.site_settings (id, name) values (2, 'x');
    denied := false;
  exception when insufficient_privilege or others then
    denied := true;
  end;
  if not denied then raise exception 'FAIL G56: tenant inserted site_settings'; end if;

  begin
    update public.posts set title = 'PWNED';
    get diagnostics n = row_count;
    denied := (n = 0);
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then raise exception 'FAIL G56: tenant updated posts'; end if;

  begin
    delete from public.posts;
    get diagnostics n = row_count;
    denied := (n = 0);
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then raise exception 'FAIL G56: tenant deleted posts'; end if;

  reset role;
  if (select name from public.site_settings where id = 1) <> 'Owner' then
    raise exception 'FAIL G56: site_settings changed';
  end if;
  if (select count(*) from public.posts) < 2 then
    raise exception 'FAIL G56: posts were deleted';
  end if;
end
$$;

-- anon is refused too
do $$
declare n int; denied boolean;
begin
  set local role anon;
  begin
    update public.site_settings set name = 'DEFACED' where id = 1;
    get diagnostics n = row_count;
    denied := (n = 0);
  exception when insufficient_privilege then denied := true;
  end;
  reset role;
  if not denied then raise exception 'FAIL G56: anon updated site_settings'; end if;
end
$$;

-- Reads still work: the public profile is public, and published posts are visible.
do $$
declare n int;
begin
  set local role anon;
  select count(*) into n from public.site_settings;
  if n < 1 then raise exception 'FAIL: anon can no longer read site_settings'; end if;
  select count(*) into n from public.posts where slug = 't-pub';
  if n <> 1 then raise exception 'FAIL: anon cannot read a published post'; end if;
  reset role;
end
$$;

-- Drafts are no longer readable by any signed-in tenant.
do $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
  set local role authenticated;
  select count(*) into n from public.posts where slug = 't-draft';
  reset role;
  if n <> 0 then raise exception 'FAIL G56: tenant can read an unpublished post'; end if;
end
$$;

-- The table owner / service role keeps full access (seed scripts, the operator).
do $$
begin
  update public.site_settings set name = 'Owner' where id = 1;
  update public.posts set title = title;
end
$$;

-- ---------------------------------------------------------------------------
-- G37: a tenant cannot change status, username or id on their own profile
-- ---------------------------------------------------------------------------
do $$
declare denied boolean;
begin
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
  set local role authenticated;

  begin
    -- Any value different from the current one: the trigger fires before the CHECK,
    -- so this is rejected by the trigger whatever status the fixture happens to have.
    update public.profiles set status = status || '-changed' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
    denied := false;
  exception when insufficient_privilege then denied := true;
  end;
  if not denied then raise exception 'FAIL G37: tenant changed own status'; end if;

  begin
    update public.profiles set username = 'admin' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
    denied := false;
  exception when insufficient_privilege then denied := true;
  end;
  if not denied then raise exception 'FAIL G37: tenant renamed to a reserved word'; end if;

  begin
    update public.profiles set username = 'renamed' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
    denied := false;
  exception when insufficient_privilege then denied := true;
  end;
  if not denied then raise exception 'FAIL G37: tenant changed own username'; end if;

  begin
    update public.profiles set id = 'cccccccc-0000-0000-0000-000000000003'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001';
    denied := false;
  exception when insufficient_privilege or foreign_key_violation then denied := true;
  end;
  if not denied then raise exception 'FAIL G37: tenant changed own id'; end if;

  reset role;
end
$$;

-- The message is parseable: it carries the PROFILE_COLUMN_PROTECTED prefix.
do $$
declare msg text;
begin
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
  set local role authenticated;
  begin
    -- Any value different from the current one: the trigger fires before the CHECK,
    -- so this is rejected by the trigger whatever status the fixture happens to have.
    update public.profiles set status = status || '-changed' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
  exception when insufficient_privilege then
    get stacked diagnostics msg = message_text;
  end;
  reset role;
  if msg is null or msg not like 'PROFILE_COLUMN_PROTECTED%' then
    raise exception 'FAIL G37: unexpected message %', msg;
  end if;
end
$$;

-- Ordinary edits still work, and only to one's OWN row.
do $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
  set local role authenticated;

  update public.profiles set name = 'A renamed', role = 'Engineer'
   where id = 'aaaaaaaa-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: tenant cannot edit own profile fields'; end if;

  update public.profiles set name = 'hijacked'
   where id = 'bbbbbbbb-0000-0000-0000-000000000002';
  get diagnostics n = row_count;
  reset role;
  if n <> 0 then raise exception 'FAIL: tenant A edited tenant B'; end if;
end
$$;

-- An update that leaves the protected columns UNCHANGED is not a violation, even
-- when the client sends them (the settings form may round-trip a whole row).
do $$
declare n int; cur record;
begin
  select username, status into cur from public.profiles
   where id = 'aaaaaaaa-0000-0000-0000-000000000001';
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
  set local role authenticated;
  update public.profiles set username = cur.username, status = cur.status, name = 'A again'
   where id = 'aaaaaaaa-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  reset role;
  if n <> 1 then raise exception 'FAIL: no-op write of protected columns was refused'; end if;
end
$$;

-- The operator (table owner / dashboard / service role) can still change them.
do $$
begin
  -- 'suspended' from 0009 on, 'rejected' before it.
  update public.profiles
     set status = case when exists (select 1 from pg_constraint
                                     where conname = 'profiles_status_check'
                                       and pg_get_constraintdef(oid) like '%suspended%')
                       then 'suspended' else 'rejected' end
   where id = 'bbbbbbbb-0000-0000-0000-000000000002';
  update public.profiles set status = 'approved' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
end
$$;

-- ---------------------------------------------------------------------------
-- Idempotency: the migration can be applied a second time.
-- (Run it separately: psql -f supabase/migrations/0007_security_lockdown.sql)
-- ---------------------------------------------------------------------------

-- Cleanup of fixtures.
begin;
  delete from public.posts where slug in ('t-pub', 't-draft');
  delete from public.profiles where id in
    ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002');
  delete from auth.users where id in
    ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002');
commit;

do $$ begin raise notice '0007_security_lockdown: all checks passed'; end $$;
