# Takedown and abuse handling

Open signup with no review (ADR-020) means the operator, not a gate, handles abuse
after the fact. This is the procedure and what each step does and does not do.

## What the platform does by itself
- **Empty portfolios are `noindex`** and absent from the sitemap and the homepage
  showcase until the owner has a name of their own *and* one published item
  (`lib/indexing.ts`). A squatter who never fills a page gets no search presence.
- Registration is behind Turnstile, a honeypot, a per-IP limit (in-memory, per
  instance: a speed bump, not a guarantee - ADR-011) and a consent record.
- **Operator to-do, not code:** enable Supabase's own CAPTCHA protection (the
  registration route is not the only door - the anon key is public).

## Taking a portfolio down (reversible)
Supabase dashboard -> SQL editor:

```sql
update public.profiles set status = 'suspended' where username = '<username>';
```

Effect, with no deploy:
- `/<username>` and every page under it returns 404, indistinguishable from an
  unregistered name. It drops out of the sitemap and the homepage within the cache
  windows (<= 1 hour for the sitemap, <= 60 s for pages).
- The owner can still sign in; their admin shows a suspension notice and their data
  is untouched.
- **Not done:** the files in storage stay publicly reachable by direct URL, and the
  username stays reserved by that account.

To undo: `set status = 'approved'`.

Note the trigger `profiles_protect_columns`: it blocks tenants, not the SQL editor, so
this works from the dashboard and fails from any client - as intended.

## Removing an account entirely (not reversible)
Prefer asking the owner to use *Delete account* (it purges storage first). For an
account that will not, run the same sequence by hand, **storage first**:
1. Storage -> bucket `media` -> delete the folder named by the user's id.
2. Authentication -> Users -> delete the user. Foreign keys cascade the profile and
   every content row, and the username becomes available again.

Deleting the user first leaves their files public with no owner.

## Reports
People report problems through `/contact` (topic *Report incorrect data* or
*Other*), which emails `CONTACT_TO_EMAIL`. The platform promises no response time;
decide and publish one only if you can keep it.
