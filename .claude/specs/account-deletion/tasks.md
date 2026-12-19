# Account deletion - tasks (branch 0018, ADR-023 / instant-tenant-portfolio group 10)

Authoritative design: ADR-023 and `instant-tenant-portfolio` requirement 10 (commit
`8e39d3e`, branch 0011; read with `git show 8e39d3e:<path>` until it lands in development).

- [x] 10.1 `lib/admin/delete-account.ts` (order of operations, injected deps) and
      `lib/admin/account.ts` (`deleteOwnAccount`, the only wiring to Supabase)
- [x] 10.2 Storage purge: `purgeUserMedia` - UUID-only prefix, paged, recursive, fails closed
- [x] 10.3 `DeleteAccountDialog` (alertdialog, type-your-username, password, Esc/backdrop/Cancel, focus return)
- [x] 10.4 No service-role key -> pointer to `/contact`, never a fallback delete
- [x] 10.5 Landing: `/?deleted=1` shows a one-line notice
- [x] 10.6 Unit tests with injected deps (order, refusals, no account-id parameter) + fake bucket
- [x] 10.7 `supabase/tests/0018_account_deletion.test.sql` - cascade removes only the deleted tenant (PGlite)
- [x] 14 Privacy text states the limits of "permanent"
- [ ] 10.8 **On a Supabase branch (user):** two throwaway users with content and an uploaded file;
      delete A through the dialog; confirm A is gone from `auth.users`, every table and
      `storage.objects`, B untouched, `/A` is 404, and `A` can register again
- [ ] 10.9 Set `SUPABASE_SERVICE_ROLE_KEY` on the deployment (server-only); without it the dialog is replaced by a contact pointer

Deviation: the Danger zone is on the **Account** page (`/:username/admin/account`, 0017), not the
Settings page, because that page already holds the other credential actions.
