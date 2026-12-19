# Design — Instant Tenant Portfolio

## Overview

Six changes, ordered by risk (5 and 6 were added 2026-12-20 for ADR-022/023):

1. **Close the profiles hole and drop the gate** (migration `0007`) — a forward
   migration that protects `status`/`username`/`id` from tenant writes, changes the
   default to live, and renames `rejected` → `suspended`.
2. **Make the chrome tenant-scoped** — move navbar/footer/palette out of the root
   layout into the tenant layout and pass `Profile` as a prop; delete the owner
   fallbacks.
3. **Move the CMS under the tenant path** — `/:username/admin/*`, with a
   path-vs-session comparison in its layout.
4. **Consent and the privacy contact** — a checkbox, a DB-enforced consent record, `/terms`, `/privacy`, and `/contact`.
5. **Permanent self-service deletion** — a dialog and a server action that purges storage then the auth user.
6. **Fill the input gaps** — About scenes admin, a real dashboard, first-run
   checklist, per-tenant OG image, `noindex` for empty portfolios.

See [architecture.md](../../steering/architecture.md#chrome-must-be-tenant-scoped)
for the diagrams; they are not repeated here.

## Key design decisions

**D1. A trigger, not column grants, protects `profiles`.**
`before update on profiles`: when `auth.uid() is not null` (a tenant, not the
dashboard/service role) and `new.status is distinct from old.status` or
`new.username is distinct from old.username` or `new.id is distinct from old.id`,
raise. *Rejected: `revoke update … grant update (col, …)`* — it works, but every
new profile column then needs a grant or the settings form silently stops
saving it, which is the failure mode G21 already taught this repo. A trigger
protects the three columns that matter and lets new columns default to editable.

**D2. `status` keeps two values, `approved` and `suspended`.** See ADR-020's
rejected alternatives. Renaming `rejected` avoids the word implying a review
happened.

**D3. Chrome moves into the tenant layout (option 1 of the architecture note).**
*Rejected: hoisting a lookup above `SiteFrame`* — it makes every request,
including platform pages, resolve a tenant, and keeps `SettingsProvider` alive.
Cost of the chosen path: `SiteFrame` splits into `PlatformFrame` (no profile) and
`TenantFrame` (takes `profile`), and `SettingsProvider`/`useSettings` are deleted
along with every call site (`MaskReveal`, `HeroMobile`, `HeroOverlay`,
`CommandPalette`, `ContactInfo`, root layout).

**D4. The admin lives in the `(portfolio)/[username]` tree**, so it shares the
tenant layout's profile lookup, but under its **own nested layout** that opts out
of the public chrome (navbar, cursor, smooth scroll) — the same bareness
`SiteFrame` gives `/admin` today by pathname sniffing, replaced with route
structure.

**D5. Path ≠ session redirects; it does not 403.** A 403/404 on a mistyped or
stale URL is hostile to the legitimate user; the data layer is the real boundary
(Invariant 23), so the redirect leaks nothing. *Rejected: `notFound()` for a
mismatch* — hides nothing a login page would not, and strands the tenant.

**D7. Consent is enforced in `handle_new_user()`, not the route.** The anon key is
public, so `/api/register` can be skipped entirely (G38). The trigger requires
`raw_user_meta_data->>'consent' = 'true'` and a well-formed
`consent_version` (`^[0-9]{4}-[0-9]{2}-[0-9]{2}$`), raising `CONSENT_REQUIRED`.
The route and form check it first only to give a readable error.
*Rejected: a `consents` history table* (ADR-022). *Rejected: a boolean column* —
without a version there is no way to know whose consent predates a text change.

**D8. Consent columns join the protected set**, so `profiles_protect_columns`
blocks `consented_at`/`consent_version` for tenants. Re-consent therefore runs as
a Server Action using the **service-role** client, stamping `now()` itself.
*Rejected: letting the tenant write their own consent* — it works, but a record
the subject can edit is not a record.

**D9. Deletion: storage first, then the auth user, no account-id parameter.**
`deleteOwnAccount(input: { confirmUsername: string; password: string })`. Storage
is purged by listing `media/{uid}` recursively and calling `remove()` in batches
(the Storage API has no prefix-delete). *Rejected: relying on cascade* — storage
is not in the FK chain (G42). *Rejected: deleting the auth user first* — fails into
ownerless public files rather than a retryable account.

**D10. `/contact` reuses `ContactForm` with `username` omitted**, plus a topic
`<select>` whose value prefixes the subject client-side and is re-validated
server-side against an allow-list. No new route handler.

**D6. Registration returns `{ ok, username }`**; the client navigates with it.

## Components and Interfaces

New:

```ts
// src/lib/admin/paths.ts — the only place that builds an admin URL
export function adminPath(username: string, sub = ""): string; // "/bob/admin/projects"
export function ownAdminPath(profile: { username: string }, sub?: string): string;
```

```ts
// src/lib/admin/session.ts
export interface OwnProfile { id: string; username: string; status: "approved" | "suspended" }
export async function requireOwnProfile(): Promise<OwnProfile | null>; // getUser() then profiles
```

```tsx
// src/components/Layouts/TenantFrame/index.tsx
export function TenantFrame(props: { profile: Profile; children: ReactNode }): JSX.Element;
// Navbar, Footer, CommandPalette all take { profile: Profile } — no SiteSettings.
```

Modified (non-exhaustive; the `grep '"/admin' src` list is the checklist):
`api/register/route.ts` (returns `username`), `RegisterForm` (navigates with it),
`lib/supabase/middleware.ts` (guards `/:username/admin`, uses `isTenantSegment`),
`lib/safe-redirect.ts` (fallback parameterised), every admin page/action/form
(`adminPath()`), `AdminNavbar` (takes `username`), `PlatformHome` and `/register`
(copy), `getProfileByUsername` (suspended-only gate), `queries-by-user.ts`
(add `getPublishedPostCount` for noindex), `opengraph-image.tsx` (per tenant).

New (consent, contact, deletion):

```ts
// src/lib/consent.ts
export const CONSENT_VERSION = "YYYY-MM-DD"; // set by the operator with the legal text
export function needsConsent(p: { consentVersion: string | null }): boolean;

// src/lib/admin/account.ts  ("use server")
export async function acceptConsent(): Promise<ActionResult>;           // service role, stamps now()
export async function deleteOwnAccount(
  input: { confirmUsername: string; password: string },
): Promise<ActionResult>;                                               // no account id, by design
```

```
src/app/terms/page.tsx            src/app/privacy/page.tsx           src/app/contact/page.tsx
src/components/Fragments/ConsentCheckbox/      src/components/Fragments/ConsentGate/
src/components/Fragments/DeleteAccountDialog/  src/components/Layouts/PlatformFooter/
```

`DeleteAccountDialog` is a Client Component: focus trap, Escape/backdrop close,
confirm disabled until `normalise(typed) === username`, `aria-modal`, and
`role="alertdialog"` with the consequences in `aria-describedby`.
`src/lib/routes.ts` gains `"terms"`, `"privacy"` (and keeps `"contact"`).

Deleted: `PendingNotice`, `SettingsProvider`, `TEXT_LINE1/2`, `ROLES`, the
`defaultSlides` import in the tenant home, the `/images/p2,p3` fallbacks.

## Data Models

### Migration `0007_instant_access.sql` (idempotent)

```sql
-- 1. status semantics
alter table public.profiles drop constraint if exists profiles_status_check;
update public.profiles set status = 'approved'  where status = 'pending';
update public.profiles set status = 'suspended' where status = 'rejected';
alter table public.profiles alter column status set default 'approved';
alter table public.profiles add constraint profiles_status_check
  check (status in ('approved', 'suspended'));

-- 2. handle_new_user: identical to 0006 section 5 except the inserted status.
--    (create or replace function … values (…, 'approved'))

-- 3. G37: tenants may not rewrite identity or takedown state.
create or replace function public.profiles_protect_columns() returns trigger
language plpgsql security invoker as $$
begin
  if auth.uid() is not null and (
       new.id       is distinct from old.id or
       new.username is distinct from old.username or
       new.status   is distinct from old.status) then
    raise exception 'PROFILE_COLUMN_PROTECTED';
  end if;
  return new;
end $$;
drop trigger if exists profiles_protect_columns on public.profiles;
create trigger profiles_protect_columns before update on public.profiles
  for each row execute function public.profiles_protect_columns();
```

The anonymous select policy `status = 'approved'` from `0006` is **unchanged** and
now means "not suspended". Written to the repo; applied to a Supabase branch
first, then to production by the operator.

Consent additions to `0007` (same file, same idempotency):

```sql
alter table public.profiles
  add column if not exists consented_at    timestamptz,
  add column if not exists consent_version text;
-- existing rows stay NULL on purpose: nobody has consented, and a backfill would
-- fabricate agreement (G41).

-- handle_new_user(): before inserting the profile
--   if coalesce(new.raw_user_meta_data->>'consent','') <> 'true'
--      or coalesce(new.raw_user_meta_data->>'consent_version','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
--   then raise exception 'CONSENT_REQUIRED'; end if;
-- and insert consented_at = now(), consent_version = <that value>.

-- profiles_protect_columns(): add
--   or new.consented_at    is distinct from old.consented_at
--   or new.consent_version is distinct from old.consent_version
```

No schema change is needed for deletion: every content FK is already
`on delete cascade` (`0005`, lines 26, 110–112, 199, 325, 384).

Domain type: `ProfileStatus = "approved" | "suspended"`. `toProfileStatus`
defaults an unreadable value to `"suspended"` — fail closed, now meaning
"cannot confirm it is live".

## Correctness Properties

P1. For any two distinct tenants A, B and any admin path of B, a request
authenticated as A never yields a response containing B's rows.
P2. For any `profiles` update issued with a tenant JWT, `status`, `username`, `id`
are unchanged afterwards or the update is rejected.
P3. For any tenant portfolio page, the rendered HTML contains no substring from
the Owner Data set unless the tenant also entered it.
P4. For any registration that returns `ok`, the returned `username` resolves at
`/{username}` and matches `^[a-z0-9]+(-[a-z0-9]+)*$`.
P5. `adminPath(u, s)` is always `/${u}/admin${s}` and `safeInternalPath` accepts it.
P6. A suspended profile and a nonexistent username render byte-identical 404s.
P8. For any signup lacking `consent = true`, no `auth.users` or `profiles` row exists afterwards.
P9. For any tenant T, after `deleteOwnAccount`: no row in any tenant table has `user_id = T`, no object has prefix `media/T/`, and every row/object of every other tenant is unchanged.
P10. `deleteOwnAccount` for a `confirmUsername` that is not the session user's username is a no-op, for any string.
P7. No exported function in `lib/admin/` takes a username parameter to scope data.

## Error Handling

- Register, no session returned → log the *Confirm email* misconfiguration, return
  a non-success message (ADR-020).
- Trigger `PROFILE_COLUMN_PROTECTED` surfaces from `updateSettings` as a generic
  error; the settings form never sends the protected columns so a hit means
  tampering.
- Path/session mismatch → redirect; unknown username → `notFound()`; both leave
  the public queries' never-throw contract (ADR-003) untouched.
- `CONSENT_REQUIRED` from the trigger maps, in `/api/register`, to the same
  message as a missing checkbox; a direct caller sees the raw Postgres error,
  which is acceptable.
- Delete: wrong username or password → a specific error and **nothing deleted**;
  storage failure → error, nothing deleted; auth-delete failure after a storage
  purge → error with "try again" (idempotent); service-role key absent → the
  dialog is replaced by a message pointing to `/contact` — **never** a silent
  fallback to a weaker delete.
- Suspended tenant in the admin → panel renders with a notice; writes still work
  (their content is preserved for reversal).
