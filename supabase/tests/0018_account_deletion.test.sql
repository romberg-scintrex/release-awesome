-- Deleting an auth user removes that tenant's rows and ONLY that tenant's rows
-- (ADR-023, requirement 10.11 / 6.2b). Run AFTER 0001..0009 on a Supabase BRANCH
-- or throwaway project - never on production (this inserts and deletes auth.users).
--
--   psql "$BRANCH_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/0018_account_deletion.test.sql
--
-- Storage is NOT covered here: it is not in the foreign-key chain, which is why the
-- application purges it first (src/lib/admin/delete-account.ts).

do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  t text;
  n int;
  meta text := '{"consent":"true","consent_version":"2026-12-20","username":"';
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values (a, 'del-a@test.invalid', (meta || 'delete-a"}')::jsonb),
         (b, 'del-b@test.invalid', (meta || 'delete-b"}')::jsonb);

  insert into public.projects     (user_id, slug, title)       values (a, 'del-a-p', 'A'), (b, 'del-b-p', 'B');
  insert into public.testimonials (user_id, quote, name)       values (a, 'q', 'A'),       (b, 'q', 'B');
  insert into public.about_scenes (user_id, title_primary)     values (a, 'A'),            (b, 'B');
  insert into public.blogs        (user_id, slug, title)       values (a, 'del-a-b', 'A'), (b, 'del-b-b', 'B');
  insert into public.tools        (user_id, slug, name)        values (a, 'del-a-t', 'A'), (b, 'del-b-t', 'B');

  delete from auth.users where id = a;

  select count(*) into n from public.profiles where id = a;
  if n <> 0 then raise exception 'FAIL: profile of the deleted user remains'; end if;

  foreach t in array array['projects','testimonials','about_scenes','blogs','tools'] loop
    execute format('select count(*) from public.%I where user_id = $1', t) into n using a;
    if n <> 0 then raise exception 'FAIL: % row(s) of the deleted user remain in %', n, t; end if;
    execute format('select count(*) from public.%I where user_id = $1', t) into n using b;
    if n <> 1 then raise exception 'FAIL: the other tenant''s row in % is gone or changed (count %)', t, n; end if;
  end loop;

  select count(*) into n from public.profiles where id = b and username = 'delete-b';
  if n <> 1 then raise exception 'FAIL: the other tenant''s profile was touched'; end if;

  -- The released username can be registered again.
  insert into auth.users (id, email, raw_user_meta_data)
  values (gen_random_uuid(), 'del-a2@test.invalid', (meta || 'delete-a"}')::jsonb);
  select count(*) into n from public.profiles where username = 'delete-a';
  if n <> 1 then raise exception 'FAIL: username was not released for re-registration'; end if;

  -- Clean up this test's own rows.
  delete from auth.users where email in ('del-a2@test.invalid', 'del-b@test.invalid');
  raise notice 'OK: 0018 account deletion cascade';
end $$;
