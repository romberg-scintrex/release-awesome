-- 0008: reserve the `releases` username (root route /releases).
--
-- A root static route whose name is registerable gives one tenant a portfolio
-- that can never be served, silently. Additive and idempotent.
--
-- PRECHECK before applying to production - this must return 0 rows, otherwise
-- an existing tenant is already named `releases` and would be shadowed:
--   select username from public.profiles where lower(username) = 'releases';

insert into public.reserved_usernames (name) values ('releases')
on conflict (name) do nothing;
