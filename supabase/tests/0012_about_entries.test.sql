-- Tests for 0012_about_entries.sql. Run AFTER 0001..0012 on a Supabase BRANCH or
-- throwaway project - never on production (this inserts and deletes auth.users).
--
--   psql "$BRANCH_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/0012_about_entries.test.sql
--
-- Every check raises on failure; the file ends with a NOTICE on success.

do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  n int;
  meta text := '{"consent":"true","consent_version":"2026-12-20","username":"';
  failed boolean;
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values (a, 'ent-a@test.invalid', (meta || 'entries-a"}')::jsonb),
         (b, 'ent-b@test.invalid', (meta || 'entries-b"}')::jsonb);

  insert into public.about_entries (user_id, kind, title, start_year, published)
  values (a, 'experience', 'Published job', 2020, true),
         (a, 'education',  'Draft degree',  2015, false),
         (b, 'experience', 'Other job',     2019, true);

  -- Constraints.
  foreach n in array array[1, 2, 3, 4] loop
    failed := false;
    begin
      if n = 1 then insert into public.about_entries (user_id, kind, title, start_year, end_year) values (a, 'experience', 'x', 2022, 2021);
      elsif n = 2 then insert into public.about_entries (user_id, kind, title, start_year, end_year, is_current) values (a, 'experience', 'x', 2020, 2021, true);
      elsif n = 3 then insert into public.about_entries (user_id, kind, title, start_year) values (a, 'hobby', 'x', 2020);
      else insert into public.about_entries (user_id, kind, title, start_year) values (a, 'experience', '', 2020);
      end if;
    exception when check_violation then failed := true;
    end;
    if not failed then raise exception 'FAIL: constraint case % was accepted', n; end if;
  end loop;

  -- The cap: a has 1 experience; nine more fit, the eleventh does not.
  for n in 1..9 loop
    insert into public.about_entries (user_id, kind, title, start_year) values (a, 'experience', 'job ' || n, 2010 + n);
  end loop;
  failed := false;
  begin
    insert into public.about_entries (user_id, kind, title, start_year) values (a, 'experience', 'one too many', 2021);
  exception when check_violation then failed := true;
  end;
  if not failed then raise exception 'FAIL: the 11th entry of one kind was accepted'; end if;
  insert into public.about_entries (user_id, kind, title, start_year) values (a, 'education', 'a second degree', 2016);

  -- Row-level security, as an authenticated user and as anonymous.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.about_entries;
  if n <> 13 then raise exception 'FAIL: owner should see own 12 rows + the other tenant''s 1 published row, saw %', n; end if;
  update public.about_entries set title = 'hijack' where user_id = b;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: updated another tenant''s row'; end if;
  delete from public.about_entries where user_id = b;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: deleted another tenant''s row'; end if;
  failed := false;
  begin
    insert into public.about_entries (user_id, kind, title, start_year) values (b, 'experience', 'forged', 2020);
  exception when others then failed := true;
  end;
  if not failed then raise exception 'FAIL: inserted a row owned by another tenant'; end if;
  reset role;

  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  select count(*) into n from public.about_entries where user_id = a and published = false;
  if n <> 0 then raise exception 'FAIL: anonymous reader sees a draft'; end if;
  reset role;

  -- Deleting the account removes its entries and only its entries.
  delete from auth.users where id = a;
  select count(*) into n from public.about_entries where user_id = a;
  if n <> 0 then raise exception 'FAIL: % entries of the deleted user remain', n; end if;
  select count(*) into n from public.about_entries where user_id = b;
  if n <> 1 then raise exception 'FAIL: the other tenant''s entry is gone or changed'; end if;

  delete from auth.users where id = b;
  raise notice 'OK: 0012 about_entries';
end $$;
